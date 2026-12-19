
"use client";

import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithCredential,
  reload,
} from "firebase/auth";

import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "@/lib/firebase";

const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Login with email and password
export const loginUser = async (email, password) => {
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );

  return credential.user;
};

// Login with Google and validate the existing WareFlow profile.
export const loginWithGoogle = async (password = "") => {
  let credential;

  try {
    credential = await signInWithPopup(auth, googleProvider);
  } catch (error) {
    // If this email already belongs to an email/password account,
    // securely link Google using the existing account password.
    if (error.code === "auth/account-exists-with-different-credential") {
      const googleCredential =
        GoogleAuthProvider.credentialFromError(error);

      const existingEmail = error.customData?.email;

      if (!existingEmail || !googleCredential) {
        throw new Error(
          "Unable to link your Google account. Please use email and password login."
        );
      }

      if (!password) {
        throw new Error(
          "This email already has a WareFlow password. Enter your existing password, then select Google login again to link your accounts."
        );
      }

      try {
        const existingCredential = await signInWithEmailAndPassword(
          auth,
          existingEmail,
          password
        );

        credential = await linkWithCredential(
          existingCredential.user,
          googleCredential
        );
      } catch (linkError) {
        await signOut(auth).catch(() => {});
        throw linkError;
      }
    } else {
      throw error;
    }
  }

  const user = credential.user;

  try {
    await reload(user);

    if (!user.emailVerified) {
      throw new Error(
        "Your Google email could not be verified. Please try another Google account."
      );
    }

    const userRef = doc(db, "users", user.uid);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      throw new Error(
        "This Google account is not registered in WareFlow. Contact your administrator."
      );
    }

    const profile = userSnapshot.data();

    if (profile.status !== "active") {
      throw new Error(
        "Your WareFlow account is inactive. Contact your administrator."
      );
    }

    if (!["admin", "staff"].includes(profile.role)) {
      throw new Error(
        "Your account does not have permission to access WareFlow."
      );
    }

    return user;
  } catch (error) {
    await signOut(auth).catch(() => {});
    throw error;
  }
};

// Logout user
export const logoutUser = async () => {
  await signOut(auth);
};

// Get currently logged-in user
export const getCurrentUser = () => auth.currentUser;

// Get Firebase ID token
export const getCurrentUserToken = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not logged in.");
  }

  return user.getIdToken();
};

// Get user profile and role from Firestore
export const getUserProfile = async (uid) => {
  const userId = uid || auth.currentUser?.uid;

  if (!userId) {
    return null;
  }

  const userRef = doc(db, "users", userId);
  const userSnapshot = await getDoc(userRef);

  if (!userSnapshot.exists()) {
    return null;
  }

  return {
    uid: userId,
    ...userSnapshot.data(),
  };
};

// Admin creates a staff account without setting a password.
export const createStaffAccount = async ({ name, email }) => {
  const token = await getCurrentUserToken();

  const response = await fetch("/api/admin/staff", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, email }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to create staff account.");
  }

  return data;
};

// Send password setup/reset email to a staff member.
export const sendStaffSetupEmail = async (email) => {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return true;
  } catch (error) {
    console.error("Staff setup email error:", error);

    if (error.code === "auth/too-many-requests") {
      throw new Error(
        "Firebase temporarily limited email requests. Please wait before trying again."
      );
    }

    if (error.code === "auth/network-request-failed") {
      throw new Error(
        "Network error. Check your internet connection and try again."
      );
    }

    throw new Error(
      "The account was created, but the setup email could not be sent. Please try again."
    );
  }
};

// Existing password reset helper
export const resetUserPassword = async (email) => {
  await sendPasswordResetEmail(auth, email.trim());
};
