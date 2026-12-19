
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { onAuthStateChanged, reload } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth, db } from "@/lib/firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);

  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);

  const loadProfile = useCallback(async (currentUser) => {
    if (!currentUser) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);
    setProfile(null);

    try {
      const userRef = doc(db, "users", currentUser.uid);
      const userSnapshot = await getDoc(userRef);

      if (!userSnapshot.exists()) {
        setProfileError({
          type: "not-found",
          message:
            "Your account profile was not found. Please contact your administrator.",
        });
        return;
      }

      setProfile({
        uid: currentUser.uid,
        ...userSnapshot.data(),
      });
    } catch (error) {
      console.error("Unable to load user profile:", error);

      setProfileError({
        type: "unavailable",
        message:
          "We couldn't connect to your account profile. Check your internet connection and try again.",
      });
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const currentUser = auth.currentUser;

    setLoading(true);
    setUser(currentUser);

    if (!currentUser) {
      setProfile(null);
      setEmailVerified(false);
      setProfileError(null);
      setProfileLoading(false);
      setLoading(false);
      return;
    }

    try {
      // Get the latest verification status from Firebase.
      await reload(currentUser);

      setEmailVerified(currentUser.emailVerified);

      if (!currentUser.emailVerified) {
        setProfile(null);
        setProfileError(null);
        return;
      }

      await loadProfile(currentUser);
    } catch (error) {
      console.error("Unable to refresh authentication:", error);

      // Fail closed if Firebase cannot confirm verification.
      setEmailVerified(false);
      setProfile(null);
      setProfileError({
        type: "auth-refresh",
        message:
          "Unable to verify your account right now. Please check your connection and sign in again.",
      });
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;

      setLoading(true);
      setUser(currentUser);
      setProfile(null);
      setProfileError(null);

      if (!currentUser) {
        setEmailVerified(false);
        setProfileLoading(false);
        setLoading(false);
        return;
      }

      try {
        // Refresh Firebase's cached user information.
        await reload(currentUser);

        if (!active) return;

        setEmailVerified(currentUser.emailVerified);

        if (currentUser.emailVerified) {
          await loadProfile(currentUser);
        } else {
          setProfile(null);
          setProfileError(null);
        }
      } catch (error) {
        console.error("Authentication refresh failed:", error);

        if (!active) return;

        setEmailVerified(false);
        setProfile(null);
        setProfileError({
          type: "auth-refresh",
          message:
            "Unable to verify your account right now. Please check your connection and sign in again.",
        });
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        emailVerified,
        loading,
        profileLoading,
        profileError,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
