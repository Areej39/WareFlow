
import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";

/**
 * Creates an audit log entry inside an existing Firestore transaction.
 * Call this only after the operation has passed validation.
 */
export function createAuditLog(transaction, {
  action,
  module,
  description,
  performedBy,
  performedByEmail,
  performedByRole,
  targetId = null,
  targetName = null,
  metadata = {},
}) {
  const auditLogRef = adminDb.collection("auditLogs").doc();

  transaction.create(auditLogRef, {
    action,
    module,
    description,
    performedBy,
    performedByEmail: performedByEmail || null,
    performedByRole,
    targetId,
    targetName,
    metadata,
    createdAt: FieldValue.serverTimestamp(),
  });

  return auditLogRef.id;
}
