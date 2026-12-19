
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedUser } from "@/lib/server-auth";
import { createAuditLog } from "@/lib/audit-log";

const purchaseOrdersRef = adminDb.collection("purchaseOrders");

const MAX_ITEMS = 100;
const MAX_UNIT_COST = 1_000_000_000;

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function validatePurchaseOrder(data) {
  const supplierId = data.supplierId?.trim();
  const warehouseId = data.warehouseId?.trim();
  const notes = typeof data.notes === "string" ? data.notes.trim() : "";

  if (!supplierId || !warehouseId) {
    throw new Error("SUPPLIER_AND_WAREHOUSE_REQUIRED");
  }

  if (notes.length > 1000) {
    throw new Error("NOTES_TOO_LONG");
  }

  if (
    !Array.isArray(data.items) ||
    data.items.length === 0 ||
    data.items.length > MAX_ITEMS
  ) {
    throw new Error("INVALID_ITEMS");
  }

  const seenProducts = new Set();

  const items = data.items.map((item) => {
    const productId = item.productId?.trim();
    const orderedQuantity = item.orderedQuantity;
    const unitCost = item.unitCost;

    if (!productId) {
      throw new Error("INVALID_PRODUCT");
    }

    if (seenProducts.has(productId)) {
      throw new Error("DUPLICATE_PRODUCT");
    }

    seenProducts.add(productId);

    if (
      !Number.isSafeInteger(orderedQuantity) ||
      orderedQuantity <= 0
    ) {
      throw new Error("INVALID_ORDERED_QUANTITY");
    }

    if (
      typeof unitCost !== "number" ||
      !Number.isFinite(unitCost) ||
      unitCost < 0 ||
      unitCost > MAX_UNIT_COST
    ) {
      throw new Error("INVALID_UNIT_COST");
    }

    const normalizedUnitCost = roundMoney(unitCost);

    return {
      productId,
      orderedQuantity,
      receivedQuantity: 0,
      unitCost: normalizedUnitCost,
    };
  });

  return {
    supplierId,
    warehouseId,
    notes,
    items,
  };
}

// Get Purchase Orders
export async function GET(request) {
  try {
    await getAuthenticatedUser(request);

    const snapshot = await purchaseOrdersRef
      .orderBy("createdAt", "desc")
      .limit(200)
      .get();

    const orders = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }));

    return NextResponse.json({ orders }, { status: 200 });
  } catch (error) {
    console.error("Get purchase orders error:", error);

    const status =
      error.message === "UNAUTHORIZED"
        ? 401
        : error.message === "FORBIDDEN"
          ? 403
          : 500;

    return NextResponse.json(
      {
        message:
          status === 401
            ? "Please sign in again."
            : status === 403
              ? "You are not authorized to view purchase orders."
              : "Unable to load purchase orders.",
      },
      { status }
    );
  }
}

// Create a draft Purchase Order
export async function POST(request) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!["admin", "staff"].includes(user.role)) {
      return NextResponse.json(
        { message: "You are not authorized to create purchase orders." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      supplierId,
      warehouseId,
      notes,
      items,
    } = validatePurchaseOrder(body);

    const supplierRef = adminDb.collection("suppliers").doc(supplierId);
    const warehouseRef = adminDb.collection("warehouses").doc(warehouseId);

    const productRefs = items.map((item) =>
      adminDb.collection("products").doc(item.productId)
    );

    const orderRef = purchaseOrdersRef.doc();

    const result = await adminDb.runTransaction(async (transaction) => {
      // Read supplier and warehouse.
      const [supplierSnapshot, warehouseSnapshot] = await Promise.all([
        transaction.get(supplierRef),
        transaction.get(warehouseRef),
      ]);

      if (!supplierSnapshot.exists) {
        throw new Error("SUPPLIER_NOT_FOUND");
      }

      if (!warehouseSnapshot.exists) {
        throw new Error("WAREHOUSE_NOT_FOUND");
      }

      const supplier = supplierSnapshot.data();
      const warehouse = warehouseSnapshot.data();

      if ((supplier.status ?? "active") !== "active") {
        throw new Error("SUPPLIER_INACTIVE");
      }

      if ((warehouse.status ?? "active") !== "active") {
        throw new Error("WAREHOUSE_INACTIVE");
      }

      // Read all products before writing anything.
      const productSnapshots = await Promise.all(
        productRefs.map((ref) => transaction.get(ref))
      );

      const validatedItems = items.map((item, index) => {
        const productSnapshot = productSnapshots[index];

        if (!productSnapshot.exists) {
          throw new Error("PRODUCT_NOT_FOUND");
        }

        const product = productSnapshot.data();

        if ((product.status ?? "active") !== "active") {
          throw new Error("PRODUCT_INACTIVE");
        }

        const lineTotal = roundMoney(
          item.orderedQuantity * item.unitCost
        );

        if (!Number.isFinite(lineTotal)) {
          throw new Error("INVALID_ORDER_TOTAL");
        }

        return {
          productId: item.productId,
          productName: product.name,
          sku: product.sku || "",
          unit: product.unit || "",
          orderedQuantity: item.orderedQuantity,
          receivedQuantity: 0,
          unitCost: item.unitCost,
          lineTotal,
        };
      });

      const totalAmount = roundMoney(
        validatedItems.reduce(
          (total, item) => total + item.lineTotal,
          0
        )
      );

      if (!Number.isFinite(totalAmount)) {
        throw new Error("INVALID_ORDER_TOTAL");
      }

      const datePart = new Date()
        .toISOString()
        .slice(0, 10)
        .replace(/-/g, "");

      const orderNumber = `PO-${datePart}-${orderRef.id
        .slice(0, 6)
        .toUpperCase()}`;

      const orderData = {
        orderNumber,

        supplierId,
        supplierName: supplier.companyName,

        warehouseId,
        warehouseName: warehouse.name,

        items: validatedItems,

        totalAmount,
        notes,

        status: "draft",

        createdBy: user.uid,
        createdByEmail: user.email || null,

        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),

        orderedAt: null,
        receivedAt: null,
      };

      // Create the purchase order.
      transaction.create(orderRef, orderData);

      // Record the creation in the audit log.
      createAuditLog(transaction, {
        action: "CREATE",
        module: "purchase_orders",
        description: `Created purchase order ${orderNumber}.`,
        performedBy: user.uid,
        performedByEmail: user.email,
        performedByRole: user.role,
        targetId: orderRef.id,
        targetName: orderNumber,
        metadata: {
          supplierId,
          supplierName: supplier.companyName,
          warehouseId,
          warehouseName: warehouse.name,
          itemCount: validatedItems.length,
          totalAmount,
          status: "draft",
        },
      });

      return {
        id: orderRef.id,
        orderNumber,
        totalAmount,
        status: "draft",
      };
    });

    return NextResponse.json(
      {
        message: "Purchase Order draft created successfully.",
        order: result,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create purchase order error:", error);

    const errors = {
      UNAUTHORIZED: {
        status: 401,
        message: "Please sign in again.",
      },
      FORBIDDEN: {
        status: 403,
        message: "You are not authorized to create purchase orders.",
      },
      SUPPLIER_AND_WAREHOUSE_REQUIRED: {
        status: 400,
        message: "Please select a supplier and warehouse.",
      },
      NOTES_TOO_LONG: {
        status: 400,
        message: "Notes cannot exceed 1000 characters.",
      },
      INVALID_ITEMS: {
        status: 400,
        message: "Add between 1 and 100 products to the order.",
      },
      INVALID_PRODUCT: {
        status: 400,
        message: "A valid product must be selected for every item.",
      },
      DUPLICATE_PRODUCT: {
        status: 400,
        message: "A product can only appear once in a purchase order.",
      },
      INVALID_ORDERED_QUANTITY: {
        status: 400,
        message: "Ordered quantities must be positive whole numbers.",
      },
      INVALID_UNIT_COST: {
        status: 400,
        message: "Please provide a valid non-negative unit cost.",
      },
      SUPPLIER_NOT_FOUND: {
        status: 404,
        message: "Selected supplier does not exist.",
      },
      SUPPLIER_INACTIVE: {
        status: 400,
        message: "Selected supplier is inactive.",
      },
      WAREHOUSE_NOT_FOUND: {
        status: 404,
        message: "Selected warehouse does not exist.",
      },
      WAREHOUSE_INACTIVE: {
        status: 400,
        message: "Selected warehouse is inactive.",
      },
      PRODUCT_NOT_FOUND: {
        status: 404,
        message: "One of the selected products does not exist.",
      },
      PRODUCT_INACTIVE: {
        status: 400,
        message: "One of the selected products is inactive.",
      },
      INVALID_ORDER_TOTAL: {
        status: 400,
        message: "The purchase order total is invalid.",
      },
    };

    const knownError = errors[error.message];

    return NextResponse.json(
      {
        message: knownError
          ? knownError.message
          : process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to create purchase order.",
      },
      { status: knownError?.status || 500 }
    );
  }
}
