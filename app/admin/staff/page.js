
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

import ProtectedRoute from "@/components/auth/ProtectedRoute";

import {
  createStaffAccount,
  getCurrentUserToken,
  sendStaffSetupEmail,
} from "@/lib/auth";

import {
  UserPlus,
  Users,
  Mail,
  Search,
  RefreshCw,
  UserCheck,
  UserX,
  Power,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowLeft,
  Send,
} from "lucide-react";

async function readApiResponse(response, fallbackMessage) {
  const responseText = await response.text();

  let data = {};

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    console.error("Invalid API response:", {
      status: response.status,
      statusText: response.statusText,
      body: responseText,
    });

    throw new Error(
      `The server returned an invalid response (HTTP ${response.status}). Check your terminal for details.`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.message || `${fallbackMessage} (HTTP ${response.status}).`
    );
  }

  return data;
}

function StaffManagement() {
  const [staff, setStaff] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [sendingSetupEmail, setSendingSetupEmail] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [pendingAction, setPendingAction] = useState(null);
  const [pendingSetup, setPendingSetup] = useState(null);

  const [cooldown, setCooldown] = useState(0);

  // Email cooldown countdown.
  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => {
      setCooldown((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const startCooldown = () => {
    setCooldown(60);
  };

  // Load staff accounts.
  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = await getCurrentUserToken();

      const response = await fetch("/api/admin/staff", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await readApiResponse(
        response,
        "Unable to load staff accounts"
      );

      setStaff(Array.isArray(data.staff) ? data.staff : []);
    } catch (err) {
      console.error("Load staff error:", err);
      setError(err.message || "Unable to load staff accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  // Send password setup email.
  const handleSendSetupEmail = async (emailAddress, staffName) => {
    if (cooldown > 0 || sendingSetupEmail) return;

    setSendingSetupEmail(true);
    setError("");
    setSuccess("");

    try {
      await sendStaffSetupEmail(emailAddress);

      setPendingSetup(null);
      startCooldown();

      setSuccess(
        `Password setup email sent to ${emailAddress}. The staff member can choose their own password.`
      );
    } catch (err) {
      console.error("Setup email error:", err);

      startCooldown();

      setPendingSetup({
        email: emailAddress,
        name: staffName,
      });

      setError(err.message || "Unable to send the setup email.");
    } finally {
      setSendingSetupEmail(false);
    }
  };

  // Create staff account.
  const handleCreateStaff = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setCreating(true);

    try {
      const result = await createStaffAccount({
        name: name.trim(),
        email: email.trim(),
      });

      const createdStaff = result.staff;

      setName("");
      setEmail("");

      await loadStaff();

      if (cooldown > 0) {
        setPendingSetup({
          email: createdStaff.email,
          name: createdStaff.displayName,
        });

        setSuccess(
          "Staff account created successfully. You can send the password setup email when the cooldown ends."
        );

        return;
      }

      try {
        await sendStaffSetupEmail(createdStaff.email);

        setPendingSetup(null);
        startCooldown();

        setSuccess(
          `Staff account created and password setup email sent to ${createdStaff.email}.`
        );
      } catch (emailError) {
        console.error("Setup email error:", emailError);

        startCooldown();

        setPendingSetup({
          email: createdStaff.email,
          name: createdStaff.displayName,
        });

        setError(
          `The staff account was created, but the setup email was not sent. ${emailError.message}`
        );
      }
    } catch (err) {
      console.error("Create staff error:", err);
      setError(err.message || "Unable to create staff account.");
    } finally {
      setCreating(false);
    }
  };

  // Perform deactivate, reactivate, or delete.
  const handleStaffAction = async () => {
    if (!pendingAction) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const token = await getCurrentUserToken();

      const response = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          uid: pendingAction.uid,
          action: pendingAction.action,
        }),
      });

      const data = await readApiResponse(
        response,
        "Unable to update staff account"
      );

      setSuccess(data.message || "Staff account updated successfully.");
      setPendingAction(null);

      await loadStaff();
    } catch (err) {
      console.error("Staff action error:", err);
      setError(err.message || "Unable to update staff account.");
      setPendingAction(null);
    } finally {
      setActionLoading(false);
    }
  };

  // Search and filter.
  const filteredStaff = useMemo(() => {
    return staff.filter((member) => {
      const searchText = search.toLowerCase();

      const matchesSearch =
        (member.displayName || "").toLowerCase().includes(searchText) ||
        (member.email || "").toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "all" || member.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [staff, search, statusFilter]);

  const activeCount = staff.filter(
    (member) => member.status === "active"
  ).length;

  const inactiveCount = staff.filter(
    (member) => member.status === "inactive"
  ).length;

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const openConfirmation = (member, action) => {
    setPendingAction({
      uid: member.uid,
      name: member.displayName,
      email: member.email,
      action,
    });
  };

  const confirmationContent = {
    deactivate: {
      title: "Deactivate Staff Account",
      description:
        "This staff member will no longer be able to sign in. You can reactivate the account later.",
      button: "Deactivate Account",
      color: "bg-amber-600 hover:bg-amber-700",
    },
    reactivate: {
      title: "Reactivate Staff Account",
      description:
        "This staff member will be able to sign in again, subject to email verification.",
      button: "Reactivate Account",
      color: "bg-cyan-600 hover:bg-cyan-700",
    },
    delete: {
      title: "Permanently Delete Account",
      description:
        "This permanently removes the staff account from Firebase Authentication and its profile from Firestore. Accounts with stock transaction history cannot be deleted.",
      button: "Permanently Delete",
      color: "bg-red-600 hover:bg-red-700",
    },
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        {/* Page heading */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-cyan-600 dark:text-cyan-400">
              <ShieldCheck size={17} />
              Administration
            </div>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Staff Management
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Create, manage and monitor your warehouse staff accounts.
            </p>
          </div>

          <button
            type="button"
            onClick={loadStaff}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-700 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Notifications */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-300">
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Retry setup email */}
        {pendingSetup && (
          <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-300">
                Password setup email still needs to be sent
              </p>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-400">
                {pendingSetup.name} · {pendingSetup.email}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                handleSendSetupEmail(
                  pendingSetup.email,
                  pendingSetup.name
                )
              }
              disabled={sendingSetupEmail || cooldown > 0}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send size={16} />
              {sendingSetupEmail
                ? "Sending..."
                : cooldown > 0
                  ? `Try again in ${cooldown}s`
                  : "Retry Setup Email"}
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard title="Total Staff" value={staff.length} icon={Users} />
          <StatCard title="Active Staff" value={activeCount} icon={UserCheck} />
          <StatCard title="Inactive Staff" value={inactiveCount} icon={UserX} />
        </div>

        {/* Create staff */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-400">
              <UserPlus size={22} />
            </div>

            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">
                Create Staff Account
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Add a staff member. They will choose their own password.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCreateStaff}
            className="grid gap-5 md:grid-cols-2"
          >
            <FormField label="Full Name">
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter staff name"
                className="staff-input"
              />
            </FormField>

            <FormField label="Email Address">
              <div className="relative">
                <Mail
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@example.com"
                  className="staff-input staff-icon-input"
                />
              </div>
            </FormField>

            <div className="md:col-span-2">
              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                A password setup email will be sent to the staff member.
                They will create their own password and verify their email
                before signing in.
              </p>
            </div>

            <div className="flex items-end justify-end md:col-span-2">
              <button
                type="submit"
                disabled={creating || sendingSetupEmail}
                className="flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <UserPlus size={17} />
                {creating ? "Creating Account..." : "Create Staff Account"}
              </button>
            </div>
          </form>
        </section>

        {/* Staff list */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 p-5 dark:border-slate-800 sm:p-6">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-900 dark:text-white">
                All Staff Accounts
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                View and manage accounts created by your administrator.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="staff-input staff-search-input"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
              <RefreshCw size={19} className="animate-spin" />
              Loading staff accounts...
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <Users
                size={35}
                className="mx-auto mb-3 text-slate-300 dark:text-slate-700"
              />
              <h3 className="font-semibold text-slate-800 dark:text-white">
                No staff accounts found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {staff.length === 0
                  ? "Create your first staff account using the form above."
                  : "Try changing your search or status filter."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Staff Member</th>
                    <th className="px-6 py-4 font-semibold">Email</th>
                    <th className="px-6 py-4 font-semibold">Created</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                    <th className="px-6 py-4 text-right font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStaff.map((member) => (
                    <tr
                      key={member.uid}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-100 font-semibold text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-400">
                            {member.displayName?.charAt(0)?.toUpperCase() || "S"}
                          </div>

                          <div>
                            <p className="font-semibold text-slate-800 dark:text-white">
                              {member.displayName || "Unnamed Staff"}
                            </p>
                            <p className="text-xs text-slate-500">Staff</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <p className="text-slate-600 dark:text-slate-300">
                          {member.email}
                        </p>

                        {member.emailVerified === true ? (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400">
                            <CheckCircle2 size={13} />
                            Email verified
                          </span>
                        ) : member.emailVerified === false ? (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <AlertCircle size={13} />
                            Email not verified
                          </span>
                        ) : (
                          <span className="mt-1 text-xs text-slate-400">
                            Verification status unavailable
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-slate-500 dark:text-slate-400">
                        {formatDate(member.createdAt)}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            member.status === "active"
                              ? "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-400"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              member.status === "active"
                                ? "bg-cyan-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {member.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {member.status === "active" &&
                            member.emailVerified === false && (
                              <button
                                type="button"
                                title="Resend password setup email"
                                onClick={() =>
                                  handleSendSetupEmail(
                                    member.email,
                                    member.displayName
                                  )
                                }
                                disabled={sendingSetupEmail || cooldown > 0}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-200 px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-900 dark:text-cyan-400 dark:hover:bg-cyan-950/40"
                              >
                                <Send size={14} />
                                {sendingSetupEmail
                                  ? "Sending..."
                                  : cooldown > 0
                                    ? `${cooldown}s`
                                    : "Resend Email"}
                              </button>
                            )}

                          <button
                            type="button"
                            title={
                              member.status === "active"
                                ? "Deactivate"
                                : "Reactivate"
                            }
                            onClick={() =>
                              openConfirmation(
                                member,
                                member.status === "active"
                                  ? "deactivate"
                                  : "reactivate"
                              )
                            }
                            className={`rounded-lg p-2 transition ${
                              member.status === "active"
                                ? "text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                : "text-cyan-600 hover:bg-cyan-50 dark:hover:bg-cyan-950/30"
                            }`}
                          >
                            <Power size={17} />
                          </button>

                          <button
                            type="button"
                            title="Permanently delete"
                            onClick={() => openConfirmation(member, "delete")}
                            className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Showing {filteredStaff.length} of {staff.length} staff accounts
          </div>
        </section>
      </div>

      {/* Confirmation modal */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 py-6">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-400">
                {pendingAction.action === "delete" ? (
                  <Trash2 size={21} />
                ) : (
                  <Power size={21} />
                )}
              </div>

              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={actionLoading}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close confirmation"
              >
                <X size={19} />
              </button>
            </div>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {confirmationContent[pendingAction.action].title}
            </h3>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {confirmationContent[pendingAction.action].description}
            </p>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <p className="font-semibold text-slate-800 dark:text-white">
                {pendingAction.name}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {pendingAction.email}
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setPendingAction(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={handleStaffAction}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${confirmationContent[pendingAction.action].color}`}
              >
                {actionLoading
                  ? "Please wait..."
                  : confirmationContent[pendingAction.action].button}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .staff-input {
          width: 100%;
          border: 1px solid rgb(226 232 240);
          border-radius: 0.75rem;
          background: white;
          padding: 0.75rem 1rem;
          font-size: 0.875rem;
          color: rgb(15 23 42);
          outline: none;
          transition: border-color 150ms, box-shadow 150ms;
        }

        .staff-input:focus {
          border-color: rgb(6 182 212);
          box-shadow: 0 0 0 3px rgb(6 182 212 / 12%);
        }

        .dark .staff-input {
          border-color: rgb(51 65 85);
          background: rgb(2 6 23);
          color: white;
        }

        .staff-input::placeholder {
          color: rgb(148 163 184);
        }

        .staff-search-input,
        .staff-icon-input {
          padding-left: 2.75rem !important;
        }
      `}</style>
    </main>
  );
}

function FormField({ label, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}

function StatCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {value}
          </p>
        </div>

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-400">
          <Icon size={21} />
        </div>
      </div>
    </div>
  );
}

export default function StaffManagementPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <StaffManagement />
    </ProtectedRoute>
  );
}
