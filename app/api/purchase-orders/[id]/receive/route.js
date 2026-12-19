
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createAuditLog } from "@/lib/audit-log";

export async function PATCH(request, { params }) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!["admin", "staff"].includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to receive stock." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Purchase order ID is required." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { items } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { message: "Select at least one item to receive." },
        { status: 400 }
      );
    }

    if (items.length > 100) {
      return NextResponse.json(
        { message: "Too many items in one receipt." },
        { status: 400 }
      );
    }

    const receivedItems = new Map();

    for (const item of items) {
      const productId = item?.productId;
      const receivedQuantity = Number(item?.receivedQuantity);

      if (
        typeof productId !== "string" ||
        !productId.trim() ||
        !Number.isSafeInteger(receivedQuantity) ||
        receivedQuantity <= 0
      ) {
        return NextResponse.json(
          {
            message:
              "Each received item must have a valid product and positive whole-number quantity.",
          },
          { status: 400 }
        );
      }

      if (receivedItems.has(productId)) {
        return NextResponse.json(
          {
            message:
              "Duplicate products are not allowed in one receipt.",
          },
          { status: 400 }
        );
      }

      receivedItems.set(productId, receivedQuantity);
    }

    const orderRef = adminDb
      .collection("purchaseOrders")
      .doc(id);

    const result = await adminDb.runTransaction(async (transaction) => {
      // Read the purchase order first.
      const orderSnapshot = await transaction.get(orderRef);

      if (!orderSnapshot.exists) {
        throw new Error("PURCHASE_ORDER_NOT_FOUND");
      }

      const order = orderSnapshot.data();

      if (
        order.status !== "ordered" &&
        order.status !== "partially_received"
      ) {
        throw new Error("INVALID_ORDER_STATUS");
      }

      if (!Array.isArray(order.items) || order.items.length === 0) {
        throw new Error("ORDER_HAS_NO_ITEMS");
      }

      const orderItemsByProduct = new Map(
        order.items.map((item) => [item.productId, item])
      );

      // Validate all requested products against the purchase order.
      for (const productId of receivedItems.keys()) {
        if (!orderItemsByProduct.has(productId)) {
          throw new Error("PRODUCT_NOT_IN_ORDER");
        }
      }

      const plans = [];

      // Read inventory and product documents before making writes.
      for (const [productId, receivedQuantity] of receivedItems) {
        const orderItem = orderItemsByProduct.get(productId);
        const alreadyReceived = Number(orderItem.receivedQuantity || 0);
        const orderedQuantity = Number(orderItem.orderedQuantity);

        if (
          !Number.isSafeInteger(orderedQuantity) ||
          orderedQuantity <= 0 ||
          !Number.isSafeInteger(alreadyReceived) ||
          alreadyReceived < 0 ||
          alreadyReceived > orderedQuantity
        ) {
          throw new Error("INVALID_ORDER_ITEM_DATA");
        }

        const pendingQuantity = orderedQuantity - alreadyReceived;

        if (receivedQuantity > pendingQuantity) {
          throw new Error("RECEIVED_QUANTITY_EXCEEDS_PENDING");
        }

        const inventoryQuery = adminDb
          .collection("inventory")
          .where("productId", "==", productId)
          .where("warehouseId", "==", order.warehouseId);

        const inventorySnapshot = await transaction.get(inventoryQuery);

        if (inventorySnapshot.size > 1) {
          throw new Error("DUPLICATE_INVENTORY_RECORDS");
        }

        const productRef = adminDb
          .collection("products")
          .doc(productId);

        const productSnapshot = await transaction.get(productRef);

        const productData = productSnapshot.exists
          ? productSnapshot.data()
          : {};

        let inventoryRef = null;
        let previousQuantity = 0;

        if (!inventorySnapshot.empty) {
          const inventoryDoc = inventorySnapshot.docs[0];
          const inventoryData = inventoryDoc.data();


          if ((inventoryData.status ?? "active") !== "active") {
            throw new Error("INVENTORY_RECORD_INACTIVE");
          }

          previousQuantity = Number(inventoryData.quantity);

          if (
            !Number.isSafeInteger(previousQuantity) ||
            previousQuantity < 0 ||
            !Number.isSafeInteger(previousQuantity + receivedQuantity)
          ) {
            throw new Error("INVALID_INVENTORY_QUANTITY");
          }

          inventoryRef = inventoryDoc.ref;
        } else {
          inventoryRef = adminDb.collection("inventory").doc();
        }

        const newQuantity = previousQuantity + receivedQuantity;

        const transactionRef = adminDb
          .collection("stockTransactions")
          .doc();

        plans.push({
          orderItem,
          productId,
          receivedQuantity,
          inventoryRef,
          inventoryExists: !inventorySnapshot.empty,
          previousQuantity,
          newQuantity,
          categoryName: productData.categoryName || "",
          transactionRef,
        });
      }

      // All reads are complete. Now perform the writes.
      const updatedItems = order.items.map((item) => {
        const receivedQuantity = receivedItems.get(item.productId);

        if (receivedQuantity === undefined) {
          return item;
        }

        return {
          ...item,
          receivedQuantity:
            Number(item.receivedQuantity || 0) + receivedQuantity,
        };
      });

      const isFullyReceived = updatedItems.every(
        (item) =>
          Number(item.receivedQuantity || 0) >=
          Number(item.orderedQuantity)
      );

      // Update inventory and create stock transaction history.
      for (const plan of plans) {
        const {
          orderItem,
          productId,
          receivedQuantity,
          inventoryRef,
          inventoryExists,
          previousQuantity,
          newQuantity,
          categoryName,
          transactionRef,
        } = plan;

        if (inventoryExists) {
          transaction.update(inventoryRef, {
            quantity: newQuantity,
            updatedAt: FieldValue.serverTimestamp(),
          });
        } else {
          transaction.set(inventoryRef, {
            productId,
            productName: orderItem.productName,
            sku: orderItem.sku || "",
            categoryName,
            warehouseId: order.warehouseId,
            warehouseName: order.warehouseName,
            quantity: newQuantity,
            reorderLevel: 0,
            status: "active",
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }

        transaction.set(transactionRef, {
          type: "receive",
          inventoryId: inventoryRef.id,
          productId,
          productName: orderItem.productName,
          sku: orderItem.sku || "",
          warehouseId: order.warehouseId,
          warehouseName: order.warehouseName,
          quantityChanged: receivedQuantity,
          change: receivedQuantity,
          previousQuantity,
          newQuantity,
          reason: `Received against purchase order ${order.orderNumber}`,
          purchaseOrderId: id,
          purchaseOrderNumber: order.orderNumber,
          performedBy: user.uid,
          performedByEmail: user.email || "",
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      // Update purchase order.
      const newStatus = isFullyReceived
        ? "received"
        : "partially_received";

      transaction.update(orderRef, {
        items: updatedItems,
        status: newStatus,
        lastReceivedAt: FieldValue.serverTimestamp(),
        receivedAt: isFullyReceived
          ? FieldValue.serverTimestamp()
          : null,
        lastReceivedBy: user.uid,
        lastReceivedByEmail: user.email || "",
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Record receiving activity in the audit log.
      createAuditLog(transaction, {
        action: "RECEIVE",
        module: "purchase_orders",
        description: `Received items against purchase order ${order.orderNumber || id}.`,
        performedBy: user.uid,
        performedByEmail: user.email,
        performedByRole: user.role,
        targetId: id,
        targetName: order.orderNumber || id,
        metadata: {
          previousStatus: order.status,
          newStatus,
          supplierName: order.supplierName || "",
          warehouseName: order.warehouseName || "",
          receivedItems: plans.map((plan) => ({
            productId: plan.productId,
            productName: plan.orderItem.productName,
            quantityReceived: plan.receivedQuantity,
            previousInventoryQuantity: plan.previousQuantity,
            newInventoryQuantity: plan.newQuantity,
          })),
        },
      });

      return {
        orderNumber: order.orderNumber,
        status: newStatus,
        items: updatedItems,
      };
    });

    return NextResponse.json({
      message: "Purchase order items received successfully.",
      order: result,
    });
  } catch (error) {
    console.error("Receive purchase order error:", error);

    const errorResponses = {
      UNAUTHORIZED: {
        status: 401,
        message: "Please sign in again.",
      },
      FORBIDDEN: {
        status: 403,
        message: "You do not have permission to receive stock.",
      },
      PURCHASE_ORDER_NOT_FOUND: {
        status: 404,
        message: "Purchase order not found.",
      },
      INVALID_ORDER_STATUS: {
        status: 400,
        message:
          "Only ordered or partially received purchase orders can receive items.",
      },
      ORDER_HAS_NO_ITEMS: {
        status: 400,
        message: "This purchase order has no items.",
      },
      PRODUCT_NOT_IN_ORDER: {
        status: 400,
        message:
          "A selected product does not belong to this purchase order.",
      },
      INVALID_ORDER_ITEM_DATA: {
        status: 400,
        message:
          "The purchase order contains invalid item quantities.",
      },
      RECEIVED_QUANTITY_EXCEEDS_PENDING: {
        status: 400,
        message:
          "Received quantity cannot exceed the remaining ordered quantity.",
      },
      DUPLICATE_INVENTORY_RECORDS: {
        status: 409,
        message:
          "Multiple inventory records exist for the same product and warehouse. Resolve the duplicate records before receiving stock.",
      },
      INVENTORY_RECORD_INACTIVE: {
        status: 400,
        message:
          "The inventory record for a selected product is inactive. Reactivate it before receiving stock.",
      },
      INVALID_INVENTORY_QUANTITY: {
        status: 400,
        message: "The existing inventory quantity is invalid.",
      },
    };

    const knownError = errorResponses[error.message];

    if (knownError) {
      return NextResponse.json(
        { message: knownError.message },
        { status: knownError.status }
      );
    }

    return NextResponse.json(
      {
        message:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to receive purchase order items.",
      },
      { status: 500 }
    );
  }
}
