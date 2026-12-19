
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
        { message: "You are not authorized to cancel purchase orders." },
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

    let body = {};

    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const reason =
      typeof body.reason === "string" ? body.reason.trim() : "";

    if (reason.length > 500) {
      return NextResponse.json(
        { message: "Cancellation reason cannot exceed 500 characters." },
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

      if (!["draft", "ordered"].includes(order.status)) {
        throw new Error("INVALID_CANCELLATION_STATUS");
      }

      if (!Array.isArray(order.items) || order.items.length === 0) {
        throw new Error("INVALID_ORDER_ITEMS");
      }

      const hasReceivedItems = order.items.some(
        (item) => Number(item.receivedQuantity || 0) > 0
      );

      if (hasReceivedItems) {
        throw new Error("ORDER_HAS_RECEIVED_ITEMS");
      }

      // Cancel the purchase order.
      transaction.update(orderRef, {
        status: "cancelled",
        cancellationReason: reason || null,
        cancelledAt: FieldValue.serverTimestamp(),
        cancelledBy: user.uid,
        cancelledByEmail: user.email || null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      // Record the cancellation in the audit log.
      createAuditLog(transaction, {
        action: "CANCEL",
        module: "purchase_orders",
        description: `Cancelled purchase order ${order.orderNumber || id}.`,
        performedBy: user.uid,
        performedByEmail: user.email,
        performedByRole: user.role,
        targetId: id,
        targetName: order.orderNumber || id,
        metadata: {
          previousStatus: order.status,
          newStatus: "cancelled",
          cancellationReason: reason || null,
          supplierName: order.supplierName || "",
          warehouseName: order.warehouseName || "",
          totalAmount: order.totalAmount || 0,
          itemCount: order.items.length,
        },
      });

      return {
        id,
        orderNumber: order.orderNumber,
        status: "cancelled",
      };
    });

    return NextResponse.json(
      {
        message: "Purchase Order cancelled successfully.",
        order: result,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Cancel purchase order error:", error);

    const errors = {
      UNAUTHORIZED: {
        status: 401,
        message: "Please sign in again.",
      },
      FORBIDDEN: {
        status: 403,
        message: "You are not authorized to cancel purchase orders.",
      },
      PURCHASE_ORDER_NOT_FOUND: {
        status: 404,
        message: "Purchase Order not found.",
      },
      INVALID_CANCELLATION_STATUS: {
        status: 400,
        message: "Only draft or ordered Purchase Orders can be cancelled.",
      },
      INVALID_ORDER_ITEMS: {
        status: 400,
        message: "This Purchase Order has no valid items.",
      },
      ORDER_HAS_RECEIVED_ITEMS: {
        status: 400,
        message: "A Purchase Order with received items cannot be cancelled.",
      },
    };

    const knownError = errors[error.message];

    return NextResponse.json(
      {
        message: knownError
          ? knownError.message
          : process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to cancel Purchase Order.",
      },
      { status: knownError?.status || 500 }
    );
  }
}
