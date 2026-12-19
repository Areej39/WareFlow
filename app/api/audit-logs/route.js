
import { NextResponse } from "next/server";

import { adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedAdmin } from "@/lib/server-auth";

export async function GET(request) {
  try {
    await getAuthenticatedAdmin(request);

    const snapshot = await adminDb
      .collection("auditLogs")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const logs = snapshot.docs.map((document) => {
      const data = document.data();

      return {
        id: document.id,
        ...data,
        createdAt: data.createdAt?.toDate
          ? data.createdAt.toDate().toISOString()
          : null,
      };
    });

    return NextResponse.json(
      {
        logs,
        count: logs.length,
        limit: 100,
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Audit logs API error:", error);

    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json(
        { message: "Please sign in again." },
        { status: 401 }
      );
    }

    if (error.message === "FORBIDDEN") {
      return NextResponse.json(
        { message: "Only active administrators can view audit logs." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { message: "Unable to load audit logs." },
      { status: 500 }
    );
  }
}
