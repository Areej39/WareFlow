
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  reload,
  signOut,
} from "firebase/auth";

import { auth } from "@/lib/firebase";
import { loginWithGoogle } from "@/lib/auth";

import {
  LockKeyhole,
  Mail,
  Warehouse,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

const EMAIL_COOLDOWN = 60;

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [verificationLoading, setVerificationLoading] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);

  const [verificationCooldown, setVerificationCooldown] = useState(0);
  const [resetCooldown, setResetCooldown] = useState(0);

  // Verification email cooldown
  useEffect(() => {
    if (verificationCooldown <= 0) return;

    const timer = setTimeout(() => {
      setVerificationCooldown((previous) =>
        Math.max(0, previous - 1)
      );
    }, 1000);

    return () => clearTimeout(timer);
  }, [verificationCooldown]);

  // Password reset email cooldown
  useEffect(() => {
    if (resetCooldown <= 0) return;

    const timer = setTimeout(() => {
      setResetCooldown((previous) =>
        Math.max(0, previous - 1)
      );
    }, 1000);

    return () => clearTimeout(timer);
  }, [resetCooldown]);

  // Login with email and password
  const handleLogin = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setVerificationRequired(false);
    setLoading(true);

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const user = credential.user;

      // Refresh verification status from Firebase.
      await reload(user);

      if (!user.emailVerified) {
        setVerificationRequired(true);

        try {
          // Automatically send verification email.
          if (verificationCooldown <= 0) {
            await sendEmailVerification(user);

            setVerificationCooldown(EMAIL_COOLDOWN);

            setSuccess(
              "Your password is correct, but your email is not verified. We have automatically sent you a verification email. Please check your inbox and spam folder."
            );
          } else {
            setSuccess(
              "Your email is not verified yet. A verification email was recently sent. Please check your inbox and spam folder."
            );
          }
        } catch (verificationError) {
          console.error(
            "Automatic verification email error:",
            verificationError
          );

          if (verificationError.code === "auth/too-many-requests") {
            setVerificationCooldown(EMAIL_COOLDOWN);

            setError(
              "Firebase has temporarily limited verification emails. Please wait before trying again."
            );
          } else if (
            verificationError.code === "auth/network-request-failed"
          ) {
            setError(
              "Network error. Please check your internet connection and try again."
            );
          } else {
            setError(
              "Unable to send the verification email. You can try again using the verification button below."
            );
          }
        } finally {
          // Sign out unverified users.
          await signOut(auth).catch(() => {});
        }

        return;
      }

      // Verified users can continue.
      router.replace("/");
    } catch (err) {
      console.error("Login error:", err);

      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
      }

      if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait before trying again.");
      } else if (err.code === "auth/user-disabled") {
        setError(
          "This account has been disabled. Contact your administrator."
        );
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError("Invalid email or password. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  // Login with Google
  const handleGoogleLogin = async () => {
    setError("");
    setSuccess("");
    setVerificationRequired(false);
    setGoogleLoading(true);

    try {
      await loginWithGoogle(password);

      router.replace("/");
    } catch (err) {
      console.error("Google login error:", err);

      if (err.code === "auth/popup-closed-by-user") {
        setError("Google sign-in was cancelled.");
      } else if (err.code === "auth/popup-blocked") {
        setError("Your browser blocked the Google sign-in popup.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else if (err.code === "auth/invalid-credential") {
        setError("Unable to authenticate this Google account.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many attempts. Please wait before trying again.");
      } else {
        setError(
          err.message || "Unable to sign in with Google. Please try again."
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  // Manually resend verification email
  const handleResendVerification = async () => {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    if (!password) {
      setError("Please enter your password first.");
      return;
    }

    if (verificationCooldown > 0) return;

    setVerificationLoading(true);

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const user = credential.user;

      await reload(user);

      if (user.emailVerified) {
        await signOut(auth);

        setVerificationRequired(false);
        setSuccess(
          "Your email is already verified. You can now sign in."
        );

        return;
      }

      await sendEmailVerification(user);
      await signOut(auth);

      setVerificationCooldown(EMAIL_COOLDOWN);

      setSuccess(
        "Verification email sent. Please check your inbox and spam folder."
      );
    } catch (err) {
      console.error("Verification email error:", err);

      if (auth.currentUser) {
        await signOut(auth).catch(() => {});
      }

      if (err.code === "auth/too-many-requests") {
        setError(
          "Firebase has temporarily limited requests. Please wait before trying again."
        );
        setVerificationCooldown(EMAIL_COOLDOWN);
      } else if (err.code === "auth/invalid-credential") {
        setError("Please check your email and password, then try again.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError("Unable to send verification email. Please try again later.");
      }
    } finally {
      setVerificationLoading(false);
    }
  };

  // Forgot Password
  const handleForgotPassword = async () => {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    if (resetCooldown > 0) return;

    setResetLoading(true);

    try {
      await sendPasswordResetEmail(auth, email.trim());

      setResetCooldown(EMAIL_COOLDOWN);

      setSuccess(
        "If an account exists for this email, a password reset link has been sent."
      );
    } catch (err) {
      console.error("Password reset error:", err);

      if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many requests. Please wait before trying again.");
        setResetCooldown(EMAIL_COOLDOWN);
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your internet connection.");
      } else {
        setError("Unable to send the reset email. Please try again later.");
      }
    } finally {
      setResetLoading(false);
    }
  };

  const isBusy =
    loading ||
    googleLoading ||
    resetLoading ||
    verificationLoading;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-400">
            <Warehouse size={28} />
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Welcome to WareFlow
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Sign in to manage your warehouse.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-5">

          {/* Email */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Email address
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 transition focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-500/20 dark:border-slate-700">
              <Mail size={18} className="text-slate-400" />

              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setVerificationRequired(false);
                  setError("");
                  setSuccess("");
                }}
                placeholder="admin@example.com"
                className="w-full bg-transparent py-3 text-sm outline-none dark:text-white"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={isBusy || resetCooldown > 0}
                className="text-xs font-semibold text-cyan-600 transition hover:text-cyan-700 disabled:opacity-60 dark:text-cyan-400"
              >
                {resetLoading
                  ? "Sending..."
                  : resetCooldown > 0
                    ? `Try again in ${resetCooldown}s`
                    : "Forgot password?"}
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 transition focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-500/20 dark:border-slate-700">
              <LockKeyhole size={18} className="text-slate-400" />

              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-transparent py-3 text-sm outline-none dark:text-white"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-slate-400 transition hover:text-cyan-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400"
            >
              {error}
            </div>
          )}

          {/* Success */}
          {success && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl bg-cyan-50 p-3 text-sm text-cyan-800 dark:bg-cyan-950/30 dark:text-cyan-300"
            >
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Manual Verification Email */}
          {verificationRequired && (
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={
                isBusy ||
                verificationCooldown > 0 ||
                !password
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 py-3 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-cyan-800 dark:bg-cyan-950/30 dark:text-cyan-300 dark:hover:bg-cyan-950/50"
            >
              <RefreshCw
                size={17}
                className={verificationLoading ? "animate-spin" : ""}
              />

              {verificationLoading
                ? "Sending verification email..."
                : verificationCooldown > 0
                  ? `Resend available in ${verificationCooldown}s`
                  : "Resend verification email"}
            </button>
          )}

          {/* Email and Password Sign In */}
          <button
            type="submit"
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-600 py-3 font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <KeyRound size={18} />
            {loading ? "Signing in..." : "Sign In"}
          </button>

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
            <span className="mx-3 text-xs text-slate-400">OR</span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
          </div>

          {/* Google Sign In */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isBusy}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            {googleLoading ? (
              <RefreshCw size={18} className="animate-spin" />
            ) : (
              <span className="text-lg font-bold">G</span>
            )}

            {googleLoading
              ? "Signing in with Google..."
              : "Continue with Google"}
          </button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Access is provided by your WareFlow administrator.
        </p>
      </div>
    </main>
  );
}
