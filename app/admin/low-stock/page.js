
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  AlertCircle,
  Package,
  Search,
  RefreshCw,
  Warehouse,
} from "lucide-react";

import { getInventory } from "@/lib/inventory";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

export default function LowStockPage() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const fetchInventory = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getInventory();

      // Only active inventory should appear in stock alerts.
      // Legacy records without status are treated as active.
      const activeInventory = (data || []).filter(
        (item) => (item.status ?? "active") === "active"
      );

      setInventory(activeInventory);
    } catch (err) {
      console.error("Low stock fetch error:", err);
      setError("Unable to load inventory. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const getStatus = (item) => {
    const quantity = Number(item.quantity) || 0;
    const reorderLevel = Number(item.reorderLevel) || 0;

    if (quantity <= 0) return "out";
    if (quantity <= reorderLevel) return "low";

    return "in";
  };

  const lowStockItems = inventory.filter(
    (item) => getStatus(item) === "low"
  );

  const outOfStockItems = inventory.filter(
    (item) => getStatus(item) === "out"
  );

  const filteredInventory = useMemo(() => {
    const term = search.trim().toLowerCase();

    return inventory.filter((item) => {
      const matchesSearch =
        !term ||
        item.productName?.toLowerCase().includes(term) ||
        item.sku?.toLowerCase().includes(term) ||
        item.warehouseName?.toLowerCase().includes(term) ||
        item.categoryName?.toLowerCase().includes(term);

      const status = getStatus(item);

      const matchesFilter =
        filter === "all" ||
        (filter === "low" && status === "low") ||
        (filter === "out" && status === "out");

      return matchesSearch && matchesFilter;
    });
  }, [inventory, search, filter]);

  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <div className="space-y-6">
          {/* Page Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-6 w-6 text-cyan-600" />
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Low Stock Alerts
                </h1>
              </div>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Monitor products that need replenishment across warehouses.
              </p>
            </div>

            <button
              onClick={fetchInventory}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Active Inventory Records"
              value={inventory.length}
              icon={<Package size={21} />}
              color="cyan"
            />

            <StatCard
              title="Low Stock Items"
              value={lowStockItems.length}
              icon={<AlertTriangle size={21} />}
              color="amber"
            />

            <StatCard
              title="Out of Stock"
              value={outOfStockItems.length}
              icon={<AlertCircle size={21} />}
              color="red"
            />
          </div>

          {/* Search and Filters */}
          <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product, SKU, warehouse..."
                  className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:focus:ring-cyan-900"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all", label: "All Items" },
                  { value: "low", label: "Low Stock" },
                  { value: "out", label: "Out of Stock" },
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setFilter(option.value)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                      filter === option.value
                        ? "bg-cyan-600 text-white"
                        : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-700">
              <div>
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  Stock Overview
                </h2>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {filteredInventory.length} record(s) found
                </p>
              </div>
            </div>

            {error ? (
              <div className="p-8 text-center">
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>

                <button
                  onClick={fetchInventory}
                  className="mt-3 text-sm font-medium text-cyan-600 hover:text-cyan-700"
                >
                  Try again
                </button>
              </div>
            ) : loading ? (
              <div className="p-12 text-center text-sm text-gray-500 dark:text-gray-400">
                Loading inventory...
              </div>
            ) : filteredInventory.length === 0 ? (
              <div className="p-12 text-center">
                <Package className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600" />

                <p className="mt-3 font-medium text-gray-700 dark:text-gray-200">
                  {inventory.length === 0
                    ? "No active inventory records"
                    : filter === "all"
                      ? "No matching inventory records"
                      : filter === "low"
                        ? "No low-stock items found"
                        : "No out-of-stock items found"}
                </p>

                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {inventory.length === 0
                    ? "Active inventory records will appear here."
                    : "Try changing your search or filter."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900/60 dark:text-gray-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Product</th>
                      <th className="px-5 py-3 font-semibold">SKU</th>
                      <th className="px-5 py-3 font-semibold">Warehouse</th>
                      <th className="px-5 py-3 font-semibold">Quantity</th>
                      <th className="px-5 py-3 font-semibold">Reorder Level</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {filteredInventory.map((item) => {
                      const status = getStatus(item);

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-gray-50 dark:hover:bg-gray-700/30"
                        >
                          <td className="px-5 py-4">
                            <p className="font-medium text-gray-900 dark:text-white">
                              {item.productName || "Unnamed Product"}
                            </p>

                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {item.categoryName || "Uncategorized"}
                            </p>
                          </td>

                          <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                            {item.sku || "—"}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                              <Warehouse
                                size={15}
                                className="text-gray-400"
                              />
                              {item.warehouseName || "—"}
                            </div>
                          </td>

                          <td className="px-5 py-4 font-semibold text-gray-900 dark:text-white">
                            {Number(item.quantity) || 0}{" "}
                            <span className="font-normal text-gray-500 dark:text-gray-400">
                              {item.unit || ""}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                            {Number(item.reorderLevel) || 0}
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}

function StatCard({ title, value, icon, color }) {
  const colors = {
    cyan: "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/40 dark:text-cyan-400",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
    red: "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">
          {title}
        </p>

        <div className={`rounded-lg p-2.5 ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-4 text-2xl font-bold text-gray-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

function StatusBadge({ status }) {
  const styles = {
    low: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
    out: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400",
    in: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  };

  const labels = {
    low: "Low Stock",
    out: "Out of Stock",
    in: "In Stock",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
