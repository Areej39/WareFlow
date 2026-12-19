
import "server-only";

import { adminAuth, adminDb } from "@/lib/firebase-admin";

export async function getAuthenticatedUser(request) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED");
  }

  const token = authorization.slice(7);

  let decodedToken;

  try {
    decodedToken = await adminAuth.verifyIdToken(token, true);
  } catch (error) {
    console.error("Token verification failed:", error.code);
    throw new Error("UNAUTHORIZED");
  }

  // Reject accounts whose email has not been verified.
  if (decodedToken.email_verified !== true) {
    throw new Error("FORBIDDEN");
  }

  const userSnapshot = await adminDb
    .collection("users")
    .doc(decodedToken.uid)
    .get();

  if (!userSnapshot.exists) {
    throw new Error("FORBIDDEN");
  }

  const userData = userSnapshot.data();

  if (userData.status !== "active") {
    throw new Error("FORBIDDEN");
  }

  return {
    uid: decodedToken.uid,
    email: decodedToken.email,
    emailVerified: decodedToken.email_verified,
    role: userData.role,
  };
}

export async function getAuthenticatedAdmin(request) {
  const user = await getAuthenticatedUser(request);

  if (user.role !== "admin") {
    throw new Error("FORBIDDEN");
  }

  return user;
}
