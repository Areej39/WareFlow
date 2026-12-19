
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Clock3,
  RefreshCw,
  ScrollText,
  Search,
  UserRound,
} from "lucide-react";

import { auth } from "@/lib/firebase";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("Please sign in again.");
      }

      const token = await currentUser.getIdToken();

      const response = await fetch("/api/audit-logs", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load audit logs.");
      }

      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      console.error("Audit logs loading error:", err);
      setError(err.message || "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const modules = useMemo(() => {
    return [...new Set(logs.map((log) => log.module).filter(Boolean))].sort();
  }, [logs]);

  const actions = useMemo(() => {
    return [...new Set(logs.map((log) => log.action).filter(Boolean))].sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return logs.filter((log) => {
      const matchesSearch =
        !searchTerm ||
        [
          log.action,
          log.module,
          log.description,
          log.performedByEmail,
          log.performedBy,
          log.targetName,
          log.targetId,
        ].some((value) =>
          String(value || "").toLowerCase().includes(searchTerm)
        );

      const matchesModule =
        moduleFilter === "all" || log.module === moduleFilter;

      const matchesAction =
        actionFilter === "all" || log.action === actionFilter;

      return matchesSearch && matchesModule && matchesAction;
    });
  }, [logs, search, moduleFilter, actionFilter]);

  const uniqueUsers = useMemo(() => {
    return new Set(logs.map((log) => log.performedBy).filter(Boolean)).size;
  }, [logs]);

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <div className="space-y-8">
          <PageHeader
            eyebrow="System Activity"
            title="Audit Logs"
            description="Review important actions performed by administrators and staff across WareFlow."
            action={
              <button
                type="button"
                onClick={loadLogs}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>
            }
          />

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SummaryCard
              icon={ScrollText}
              label="Total Activities"
              value={loading ? "..." : logs.length}
              description="Latest records available"
            />

            <SummaryCard
              icon={UserRound}
              label="Users Involved"
              value={loading ? "..." : uniqueUsers}
              description="Unique accounts in these records"
            />

            <SummaryCard
              icon={Activity}
              label="Matching Activities"
              value={loading ? "..." : filteredLogs.length}
              description="Based on your current filters"
            />
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-4 border-b border-slate-200 p-5 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Activity History
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Showing the latest 100 recorded activities.
                </p>
              </div>

              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_220px]">
                <div className="relative">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search activities, users, or records..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-cyan-950"
                  />
                </div>

                <select
                  value={moduleFilter}
                  onChange={(event) => setModuleFilter(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="all">All modules</option>
                  {modules.map((module) => (
                    <option key={module} value={module}>
                      {formatLabel(module)}
                    </option>
                  ))}
                </select>

                <select
                  value={actionFilter}
                  onChange={(event) => setActionFilter(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="all">All actions</option>
                  {actions.map((action) => (
                    <option key={action} value={action}>
                      {formatLabel(action)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {filteredLogs.length} matching {filteredLogs.length === 1 ? "record" : "records"}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setModuleFilter("all");
                    setActionFilter("all");
                  }}
                  className="text-sm font-medium text-cyan-700 hover:text-cyan-800 dark:text-cyan-400"
                >
                  Clear filters
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500 dark:text-slate-400">
                <RefreshCw size={17} className="animate-spin" />
                Loading audit logs...
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="p-12 text-center">
                <ScrollText
                  size={32}
                  className="mx-auto mb-3 text-slate-300 dark:text-slate-600"
                />
                <h3 className="font-semibold text-slate-800 dark:text-white">
                  {logs.length === 0
                    ? "No audit activities yet"
                    : "No matching activities"}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {logs.length === 0
                    ? "Activities will appear here as users perform recorded operations."
                    : "Try changing your search or filters."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Activity</th>
                      <th className="px-5 py-3">Performed By</th>
                      <th className="px-5 py-3">Module</th>
                      <th className="px-5 py-3">Target</th>
                      <th className="px-5 py-3">Date & Time</th>
                      <th className="px-5 py-3">Details</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="align-top">
                        <td className="px-5 py-4">
                          <ActionBadge action={log.action} />
                          <p className="mt-2 max-w-xs text-sm text-slate-600 dark:text-slate-300">
                            {log.description || "No description provided."}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {log.performedByEmail || "Unknown user"}
                          </p>
                          <p className="mt-1 text-xs capitalize text-slate-500 dark:text-slate-400">
                            {log.performedByRole || "Unknown role"}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatLabel(log.module)}
                        </td>

                        <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {log.targetName || "—"}
                          </p>
                          {log.targetId && (
                            <p className="mt-1 max-w-[150px] truncate text-xs text-slate-400">
                              ID: {log.targetId}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          <div className="flex items-center gap-2">
                            <Clock3 size={14} className="text-slate-400" />
                            {formatDateTime(log.createdAt)}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <details className="group">
                            <summary className="cursor-pointer list-none font-medium text-cyan-700 hover:text-cyan-800 dark:text-cyan-400">
                              View details
                            </summary>

                            <div className="mt-3 min-w-[240px] max-w-sm rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                Activity metadata
                              </p>
                              {log.metadata &&
                              Object.keys(log.metadata).length > 0 ? (
                                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs text-slate-700 dark:text-slate-300">
                                  {JSON.stringify(log.metadata, null, 2)}
                                </pre>
                              ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  No additional metadata.
                                </p>
                              )}

                              {log.performedBy && (
                                <p className="mt-3 break-all border-t border-slate-200 pt-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                                  User ID: {log.performedBy}
                                </p>
                              )}
                            </div>
                          </details>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}

function SummaryCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700 dark:bg-cyan-950/50 dark:text-cyan-300">
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

function ActionBadge({ action }) {
  const styles = {
    CREATE: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    RECEIVE: "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
    ISSUE: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    ADJUST: "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
    CANCEL: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
        styles[action] ||
        "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
      }`}
    >
      {formatLabel(action)}
    </span>
  );
}

function formatLabel(value) {
  if (!value) return "Unknown";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDateTime(value) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString();
}
