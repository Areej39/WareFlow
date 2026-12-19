
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { getAuthenticatedAdmin } from "@/lib/server-auth";
import { createAuditLog } from "@/lib/audit-log";

function serializeDate(value) {
  if (!value) return null;

  if (typeof value.toDate === "function") {
    return value.toDate().toISOString();
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  return null;
}

function authErrorResponse(error) {
  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { message: "Please sign in again." },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { message: "Only active Admins can manage staff accounts." },
      { status: 403 }
    );
  }

  return null;
}

// GET: List all staff accounts with Firebase email verification status.
export async function GET(request) {
  try {
    await getAuthenticatedAdmin(request);

    const snapshot = await adminDb
      .collection("users")
      .where("role", "==", "staff")
      .get();

    const staff = await Promise.all(
      snapshot.docs.map(async (document) => {
        const data = document.data();

        let emailVerified = null;

        try {
          const authUser = await adminAuth.getUser(document.id);
          emailVerified = authUser.emailVerified;
        } catch (authError) {
          console.error(
            `Unable to retrieve Auth details for staff ${document.id}:`,
            authError
          );
        }

        return {
          uid: document.id,
          displayName: data.displayName || "",
          email: data.email || "",
          role: data.role,
          status: data.status || "inactive",
          emailVerified,
          createdAt: serializeDate(data.createdAt),
        };
      })
    );

    staff.sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime()
    );

    return NextResponse.json({ staff });
  } catch (error) {
    console.error("Staff fetch error:", error);

    const response = authErrorResponse(error);
    if (response) return response;

    return NextResponse.json(
      { message: "Unable to load staff accounts." },
      { status: 500 }
    );
  }
}

// POST: Create a staff account without an administrator-selected password.
export async function POST(request) {
  let createdUid = null;

  try {
    const admin = await getAuthenticatedAdmin(request);

    const { name, email } = await request.json();

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      !name.trim() ||
      name.trim().length > 80 ||
      !email.trim() ||
      email.trim().length > 254
    ) {
      return NextResponse.json(
        { message: "Please enter a valid staff name and email." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const displayName = name.trim();

    const userRecord = await adminAuth.createUser({
      email: normalizedEmail,
      displayName,
      disabled: false,
      emailVerified: false,
    });

    createdUid = userRecord.uid;

    const staffRef = adminDb.collection("users").doc(createdUid);

    await adminDb.runTransaction(async (transaction) => {
      transaction.create(staffRef, {
        uid: createdUid,
        displayName,
        email: normalizedEmail,
        role: "staff",
        status: "active",
        createdAt: new Date(),
        createdBy: admin.uid,
      });

      createAuditLog(transaction, {
        action: "CREATE",
        module: "staff",
        description: `Created staff account for ${displayName}.`,
        performedBy: admin.uid,
        performedByEmail: admin.email,
        performedByRole: admin.role,
        targetId: createdUid,
        targetName: displayName,
        metadata: {
          email: normalizedEmail,
          status: "active",
        },
      });
    });

    return NextResponse.json(
      {
        message:
          "Staff account created. Send the staff member a password setup email.",
        staff: {
          uid: createdUid,
          displayName,
          email: normalizedEmail,
          role: "staff",
          status: "active",
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Staff creation error:", error);

    if (createdUid) {
      try {
        await adminAuth.deleteUser(createdUid);
      } catch (rollbackError) {
        console.error("Staff creation rollback failed:", rollbackError);
      }
    }

    const response = authErrorResponse(error);
    if (response) return response;

    if (error.code === "auth/email-already-exists") {
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        message:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to create staff account.",
      },
      { status: 500 }
    );
  }
}

// PATCH: Deactivate, reactivate, or permanently delete a staff account.
export async function PATCH(request) {
  try {
    await getAuthenticatedAdmin(request);

    const { uid, action } = await request.json();

    if (
      typeof uid !== "string" ||
      !uid.trim() ||
      !["deactivate", "reactivate", "delete"].includes(action)
    ) {
      return NextResponse.json(
        { message: "Invalid staff account action." },
        { status: 400 }
      );
    }

    const staffRef = adminDb.collection("users").doc(uid);
    const staffSnapshot = await staffRef.get();

    if (!staffSnapshot.exists || staffSnapshot.data().role !== "staff") {
      return NextResponse.json(
        { message: "Staff account not found." },
        { status: 404 }
      );
    }

    const staffData = staffSnapshot.data();

    if (action === "deactivate") {
      if (staffData.status === "inactive") {
        return NextResponse.json(
          { message: "This account is already inactive." },
          { status: 400 }
        );
      }

      await adminAuth.updateUser(uid, { disabled: true });
      await adminAuth.revokeRefreshTokens(uid);

      try {
        await staffRef.update({
          status: "inactive",
          updatedAt: new Date(),
        });
      } catch (error) {
        await adminAuth.updateUser(uid, { disabled: false });
        throw error;
      }

      return NextResponse.json({
        message: "Staff account deactivated successfully.",
      });
    }

    if (action === "reactivate") {
      if (staffData.status === "active") {
        return NextResponse.json(
          { message: "This account is already active." },
          { status: 400 }
        );
      }

      await adminAuth.updateUser(uid, { disabled: false });

      try {
        await staffRef.update({
          status: "active",
          updatedAt: new Date(),
        });
      } catch (error) {
        await adminAuth.updateUser(uid, { disabled: true });
        throw error;
      }

      return NextResponse.json({
        message: "Staff account reactivated successfully.",
      });
    }

    const historySnapshot = await adminDb
      .collection("stockTransactions")
      .where("performedBy", "==", uid)
      .limit(1)
      .get();

    if (!historySnapshot.empty) {
      return NextResponse.json(
        {
          message:
            "This staff member has stock transaction history. Deactivate the account instead to preserve audit records.",
        },
        { status: 409 }
      );
    }

    await staffRef.delete();

    try {
      await adminAuth.deleteUser(uid);
    } catch (error) {
      await staffRef.set(staffData);
      throw error;
    }

    return NextResponse.json({
      message: "Staff account permanently deleted.",
    });
  } catch (error) {
    console.error("Staff account action error:", error);

    const response = authErrorResponse(error);
    if (response) return response;

    return NextResponse.json(
      {
        message:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Unable to complete the staff account action.",
      },
      { status: 500 }
    );
  }
}
