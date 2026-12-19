
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Download,
  FileSpreadsheet,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

import {
  collection,
  getDocs,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";

export default function ReportsPage() {
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [inventorySnapshot, transactionsSnapshot] =
        await Promise.all([
          getDocs(collection(db, "inventory")),
          getDocs(collection(db, "stockTransactions")),
        ]);

      setInventory(
        inventorySnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }))
      );

      setTransactions(
        transactionsSnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }))
      );
    } catch (err) {
      console.error("Reports loading error:", err);
      setError(
        "Unable to load reports. Please check your connection and Firestore permissions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((item) => {
        const date = toLocalDateString(item.createdAt);

        if (!date) return !startDate && !endDate;
        if (startDate && date < startDate) return false;
        if (endDate && date > endDate) return false;

        return true;
      })
      .sort(
        (a, b) =>
          getTimestamp(b.createdAt) -
          getTimestamp(a.createdAt)
      );
  }, [transactions, startDate, endDate]);

  const summary = useMemo(() => {
    const totalUnits = inventory.reduce(
      (total, item) =>
        total + (Number(item.quantity) || 0),
      0
    );

    const lowStock = inventory.filter((item) => {
      const quantity = Number(item.quantity) || 0;
      const reorderLevel = Number(item.reorderLevel) || 0;

      return quantity > 0 && quantity <= reorderLevel;
    });

    const outOfStock = inventory.filter(
      (item) => (Number(item.quantity) || 0) <= 0
    );

    const received = filteredTransactions
      .filter((item) => item.type === "receive")
      .reduce(
        (total, item) =>
          total + (Number(item.quantityChanged) || 0),
        0
      );

    const issued = filteredTransactions
      .filter((item) => item.type === "issue")
      .reduce(
        (total, item) =>
          total + (Number(item.quantityChanged) || 0),
        0
      );

    const adjusted = filteredTransactions.filter(
      (item) => item.type === "adjust"
    ).length;

    return {
      totalUnits,
      lowStock: lowStock.length,
      outOfStock: outOfStock.length,
      received,
      issued,
      adjusted,
    };
  }, [inventory, filteredTransactions]);

  const exportInventory = () => {
    const rows = inventory.map((item) => ({
      Product: item.productName || "",
      SKU: item.sku || "",
      Category: item.categoryName || "",
      Warehouse: item.warehouseName || "",
      Quantity: item.quantity ?? 0,
      Unit: item.unit || "",
      "Reorder Level": item.reorderLevel ?? 0,
      Status: getInventoryStatus(item),
    }));

    downloadCSV(
      rows,
      "wareflow-inventory-report.csv"
    );
  };

  const exportTransactions = () => {
    const rows = filteredTransactions.map((item) => ({
      Date: formatDateTime(item.createdAt),
      Operation: item.type || "",
      Product: item.productName || "",
      SKU: item.sku || "",
      Warehouse: item.warehouseName || "",
      "Previous Quantity": item.previousQuantity ?? "",
      "Quantity Changed": item.quantityChanged ?? "",
      Change: item.change ?? "",
      "New Quantity": item.newQuantity ?? "",
      Reason: item.reason || "",
      "Performed By": item.performedByEmail || "",
    }));

    downloadCSV(
      rows,
      "wareflow-stock-transactions-report.csv"
    );
  };

  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <div className="space-y-8">

          <PageHeader
            eyebrow="Analytics"
            title="Reports & Analytics"
            description="Monitor inventory levels and review stock movement across your warehouses."
            action={
              <button
                onClick={loadReports}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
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
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              <AlertTriangle size={20} />
              <p>{error}</p>
            </div>
          )}

          {/* Inventory statistics */}
          <section>
            <SectionHeading
              title="Inventory Overview"
              description="Current inventory information from Firestore."
            />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Inventory Records"
                value={loading ? "..." : inventory.length}
                icon={Boxes}
                description="Product and warehouse records"
              />

              <StatCard
                title="Total Stock Units"
                value={
                  loading
                    ? "..."
                    : summary.totalUnits.toLocaleString()
                }
                icon={TrendingUp}
                description="Combined available quantity"
              />

              <StatCard
                title="Low Stock"
                value={loading ? "..." : summary.lowStock}
                icon={AlertTriangle}
                description="At or below reorder level"
              />

              <StatCard
                title="Out of Stock"
                value={loading ? "..." : summary.outOfStock}
                icon={FileSpreadsheet}
                description="Records with zero units"
              />
            </div>
          </section>

          {/* Stock movement */}
          <section>
            <SectionHeading
              title="Stock Movement"
              description="Review received, issued, and adjusted stock for a selected period."
            />

            <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Filter by date
                </h3>

                <button
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                  className="text-sm font-medium text-cyan-700 hover:text-cyan-800 dark:text-cyan-400"
                >
                  Clear filters
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Start date
                  </label>

                  <input
                    type="date"
                    value={startDate}
                    max={endDate || undefined}
                    onChange={(event) =>
                      setStartDate(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-cyan-950"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    End date
                  </label>

                  <input
                    type="date"
                    value={endDate}
                    min={startDate || undefined}
                    onChange={(event) =>
                      setEndDate(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-cyan-950"
                  />
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Showing {filteredTransactions.length} matching stock operations.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="Units Received"
                value={
                  loading
                    ? "..."
                    : summary.received.toLocaleString()
                }
                icon={ArrowDownToLine}
                description="Received during selected period"
              />

              <StatCard
                title="Units Issued"
                value={
                  loading
                    ? "..."
                    : summary.issued.toLocaleString()
                }
                icon={ArrowUpFromLine}
                description="Issued during selected period"
              />

              <StatCard
                title="Adjustments"
                value={loading ? "..." : summary.adjusted}
                icon={RefreshCw}
                description="Adjustment operations"
              />
            </div>
          </section>

          {/* Inventory report */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Inventory Report
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Current quantity and reorder information.
                </p>
              </div>

              <button
                onClick={exportInventory}
                disabled={loading || inventory.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={16} />
                Export CSV
              </button>
            </div>

            {loading ? (
              <LoadingMessage />
            ) : inventory.length === 0 ? (
              <EmptyMessage message="No inventory records are available." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Warehouse</th>
                      <th className="px-5 py-3">Quantity</th>
                      <th className="px-5 py-3">Reorder Level</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {inventory.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {item.productName || "Unnamed product"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.sku || "No SKU"}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                          {item.warehouseName || "Unknown"}
                        </td>

                        <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-200">
                          {item.quantity ?? 0} {item.unit || ""}
                        </td>

                        <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                          {item.reorderLevel ?? 0}
                        </td>

                        <td className="px-5 py-4">
                          <InventoryStatus item={item} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Transaction report */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Stock Transaction Report
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Stock operations within the selected date range.
                </p>
              </div>

              <button
                onClick={exportTransactions}
                disabled={
                  loading || filteredTransactions.length === 0
                }
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={16} />
                Export CSV
              </button>
            </div>

            {loading ? (
              <LoadingMessage />
            ) : filteredTransactions.length === 0 ? (
              <EmptyMessage message="No stock transactions found for this period." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Operation</th>
                      <th className="px-5 py-3">Product</th>
                      <th className="px-5 py-3">Warehouse</th>
                      <th className="px-5 py-3">Change</th>
                      <th className="px-5 py-3">New Quantity</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTransactions.map((item) => (
                      <tr key={item.id}>
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDateTime(item.createdAt)}
                        </td>

                        <td className="px-5 py-4">
                          <OperationBadge type={item.type} />
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {item.productName || "Unknown product"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.sku || ""}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                          {item.warehouseName || "Unknown"}
                        </td>

                        <td
                          className={`px-5 py-4 font-semibold ${
                            Number(item.change) > 0
                              ? "text-emerald-600"
                              : Number(item.change) < 0
                                ? "text-red-600"
                                : "text-slate-500"
                          }`}
                        >
                          {Number(item.change) > 0 ? "+" : ""}
                          {item.change ?? 0}
                        </td>

                        <td className="px-5 py-4 font-medium text-slate-800 dark:text-slate-200">
                          {item.newQuantity ?? 0}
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

function SectionHeading({ title, description }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>

      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

function InventoryStatus({ item }) {
  const status = getInventoryStatus(item);

  const styles = {
    "Out of Stock":
      "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    "Low Stock":
      "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    "In Stock":
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  };

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}>
      {status}
    </span>
  );
}

function OperationBadge({ type }) {
  const styles = {
    receive:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    issue:
      "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    adjust:
      "bg-cyan-50 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  };

  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${styles[type] || "bg-slate-100 text-slate-600"}`}>
      {type || "Unknown"}
    </span>
  );
}

function LoadingMessage() {
  return (
    <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
      <RefreshCw size={16} className="animate-spin" />
      Loading report data...
    </div>
  );
}

function EmptyMessage({ message }) {
  return (
    <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
      {message}
    </div>
  );
}

function getInventoryStatus(item) {
  const quantity = Number(item.quantity) || 0;
  const reorderLevel = Number(item.reorderLevel) || 0;

  if (quantity <= 0) return "Out of Stock";
  if (quantity <= reorderLevel) return "Low Stock";

  return "In Stock";
}

function getTimestamp(value) {
  if (!value) return 0;

  if (typeof value.toMillis === "function") {
    return value.toMillis();
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  return 0;
}

function toLocalDateString(value) {
  const timestamp = getTimestamp(value);

  if (!timestamp) return "";

  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDateTime(value) {
  const timestamp = getTimestamp(value);

  if (!timestamp) return "Date unavailable";

  return new Date(timestamp).toLocaleString();
}

function downloadCSV(rows, filename) {
  if (!rows.length) return;

  const headers = Object.keys(rows[0]);

  const escapeCSV = (value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [
    headers.map(escapeCSV).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCSV(row[header])).join(",")
    ),
  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
