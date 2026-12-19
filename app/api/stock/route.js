
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createAuditLog } from "@/lib/audit-log";

export async function POST(request) {
  try {
    // Authenticate active admin or staff.
    const user = await getAuthenticatedUser(request);

    if (!["admin", "staff"].includes(user.role)) {
      return NextResponse.json(
        { message: "You are not authorized to manage stock." },
        { status: 403 }
      );
    }

    const { inventoryId, type, quantity, reason } =
      await request.json();

    // Validate operation type.
    if (!["receive", "issue", "adjust"].includes(type)) {
      return NextResponse.json(
        { message: "Invalid stock operation." },
        { status: 400 }
      );
    }

    // Validate inventory ID and quantity.
    if (
      typeof inventoryId !== "string" ||
      !inventoryId.trim() ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      (type !== "adjust" && quantity === 0)
    ) {
      return NextResponse.json(
        {
          message:
            "Please provide valid inventory and quantity details.",
        },
        { status: 400 }
      );
    }

    // Validate reason.
    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.trim().length > 500
    ) {
      return NextResponse.json(
        {
          message:
            "Please provide a reason (maximum 500 characters).",
        },
        { status: 400 }
      );
    }

    const inventoryRef = adminDb
      .collection("inventory")
      .doc(inventoryId);

    const transactionRef = adminDb
      .collection("stockTransactions")
      .doc();

    const result = await adminDb.runTransaction(async (transaction) => {
      const inventorySnapshot = await transaction.get(inventoryRef);

      if (!inventorySnapshot.exists) {
        throw new Error("INVENTORY_NOT_FOUND");
      }

      const inventory = inventorySnapshot.data();

      // Prevent stock operations on archived inventory.
      // Older records without a status field are treated as active.
      if ((inventory.status ?? "active") !== "active") {
        throw new Error("INVENTORY_ARCHIVED");
      }

      const previousQuantity = inventory.quantity;

      if (
        !Number.isSafeInteger(previousQuantity) ||
        previousQuantity < 0
      ) {
        throw new Error("INVALID_INVENTORY_QUANTITY");
      }

      let newQuantity;

      if (type === "receive") {
        newQuantity = previousQuantity + quantity;
      } else if (type === "issue") {
        if (quantity > previousQuantity) {
          throw new Error("INSUFFICIENT_STOCK");
        }

        newQuantity = previousQuantity - quantity;
      } else {
        // Adjust sets the exact target quantity.
        newQuantity = quantity;
      }

      if (!Number.isSafeInteger(newQuantity)) {
        throw new Error("INVALID_RESULTING_QUANTITY");
      }

      if (newQuantity === previousQuantity) {
        throw new Error("NO_STOCK_CHANGE");
      }

      const change = newQuantity - previousQuantity;
      const absoluteChange = Math.abs(change);

      // Update inventory quantity.
      transaction.update(inventoryRef, {
        quantity: newQuantity,
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Create immutable stock transaction history.
      transaction.create(transactionRef, {
        type,
        inventoryId,
        productId: inventory.productId,
        productName: inventory.productName,
        sku: inventory.sku || "",
        warehouseId: inventory.warehouseId,
        warehouseName: inventory.warehouseName,
        quantityChanged: absoluteChange,
        change,
        previousQuantity,
        newQuantity,
        reason: reason.trim(),
        performedBy: user.uid,
        performedByEmail: user.email || null,
        createdAt: FieldValue.serverTimestamp(),
      });

      // Create audit log in the same transaction.
      const actionLabels = {
        receive: "Received",
        issue: "Issued",
        adjust: "Adjusted",
      };

      createAuditLog(transaction, {
        action: type.toUpperCase(),
        module: "stock",
        description:
          `${actionLabels[type]} stock for ${inventory.productName || "an inventory item"}.`,
        performedBy: user.uid,
        performedByEmail: user.email,
        performedByRole: user.role,
        targetId: inventoryId,
        targetName: inventory.productName || "Inventory item",
        metadata: {
          sku: inventory.sku || "",
          warehouseId: inventory.warehouseId || null,
          warehouseName: inventory.warehouseName || null,
          previousQuantity,
          newQuantity,
          quantityChanged: absoluteChange,
          change,
        },
      });

      return {
        previousQuantity,
        newQuantity,
        change,
      };
    });

    return NextResponse.json(
      {
        message: "Stock operation completed successfully.",
        operation: {
          id: transactionRef.id,
          type,
          ...result,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Stock operation error:", error);

    const errors = {
      UNAUTHORIZED: {
        status: 401,
        message: "Please sign in again.",
      },
      FORBIDDEN: {
        status: 403,
        message:
          "Your account is not authorized to perform this operation.",
      },
      INVENTORY_NOT_FOUND: {
        status: 404,
        message: "Inventory record not found.",
      },
      INVENTORY_ARCHIVED: {
        status: 400,
        message:
          "This inventory record is archived. Reactivate it before performing stock operations.",
      },
      INSUFFICIENT_STOCK: {
        status: 400,
        message: "Insufficient stock available.",
      },
      NO_STOCK_CHANGE: {
        status: 400,
        message:
          "The requested quantity is already the current quantity.",
      },
      INVALID_INVENTORY_QUANTITY: {
        status: 400,
        message: "The existing inventory quantity is invalid.",
      },
      INVALID_RESULTING_QUANTITY: {
        status: 400,
        message: "The resulting quantity is too large.",
      },
    };

    const knownError = errors[error.message];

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
            : "Unable to complete stock operation.",
      },
      { status: 500 }
    );
  }
}
