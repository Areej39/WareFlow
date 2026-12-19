
import { NextResponse } from "next/server";

import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedUser } from "@/lib/server-auth";

export async function GET(request, { params }) {
  try {
    await getAuthenticatedUser(request);

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Purchase order ID is required." },
        { status: 400 }
      );
    }

    const orderRef = adminDb.collection("purchaseOrders").doc(id);
    const orderSnapshot = await orderRef.get();

    if (!orderSnapshot.exists) {
      return NextResponse.json(
        { message: "Purchase order not found." },
        { status: 404 }
      );
    }

    const order = {
      id: orderSnapshot.id,
      ...orderSnapshot.data(),
    };

    return NextResponse.json({ order }, { status: 200 });
  } catch (error) {
    console.error("Get purchase order details error:", error);

    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { message: "Please sign in to continue." },
        { status: 401 }
      );
    }

    if (error.message === "FORBIDDEN") {
      return NextResponse.json(
        { message: "You do not have permission to view this purchase order." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { message: "Unable to load purchase order details." },
      { status: 500 }
    );
  }
}
