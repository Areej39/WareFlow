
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
        { message: "You are not authorized to confirm purchase orders." },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { message: "Invalid purchase order ID." },
        { status: 400 }
      );
    }

    const orderRef = adminDb
      .collection("purchaseOrders")
      .doc(id);

    const result = await adminDb.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);

      if (!orderSnapshot.exists) {
        throw new Error("PURCHASE_ORDER_NOT_FOUND");
      }

      const order = orderSnapshot.data();

      if (order.status !== "draft") {
        throw new Error("INVALID_ORDER_STATUS");
      }

      if (
        !Array.isArray(order.items) ||
        order.items.length === 0
      ) {
        throw new Error("INVALID_ORDER_ITEMS");
      }

      // Update purchase order status.
      transaction.update(orderRef, {
        status: "ordered",
        orderedAt: FieldValue.serverTimestamp(),
        orderedBy: user.uid,
        orderedByEmail: user.email || null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Record the confirmation in the audit log.
      createAuditLog(transaction, {
        action: "MARK_ORDERED",
        module: "purchase_orders",
        description: `Marked purchase order ${order.orderNumber || id} as ordered.`,
        performedBy: user.uid,
        performedByEmail: user.email,
        performedByRole: user.role,
        targetId: id,
        targetName: order.orderNumber || id,
        metadata: {
          previousStatus: "draft",
          newStatus: "ordered",
          supplierName: order.supplierName || "",
          warehouseName: order.warehouseName || "",
          totalAmount: order.totalAmount || 0,
          itemCount: order.items.length,
        },
      });

      return {
        id,
        orderNumber: order.orderNumber,
        status: "ordered",
      };
    });

    return NextResponse.json(
      {
        message: "Purchase Order marked as ordered successfully.",
        order: result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Confirm purchase order error:", error);

    const errors = {
      UNAUTHORIZED: {
        status: 401,
        message: "Please sign in again.",
      },
      FORBIDDEN: {
        status: 403,
        message: "You are not authorized to confirm purchase orders.",
      },
      PURCHASE_ORDER_NOT_FOUND: {
        status: 404,
        message: "Purchase Order not found.",
      },
      INVALID_ORDER_STATUS: {
        status: 400,
        message: "Only draft Purchase Orders can be marked as ordered.",
      },
      INVALID_ORDER_ITEMS: {
        status: 400,
        message: "This Purchase Order has no valid items.",
      },
    };

    const knownError = errors[error.message];

    return NextResponse.json(
      {
        message: knownError
          ? knownError.message
          : process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to confirm Purchase Order.",
      },
      { status: knownError?.status || 500 }
    );
  }
}