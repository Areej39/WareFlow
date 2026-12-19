
"use client";

import { useEffect, useMemo, useState } from "react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  Boxes,
  Package,
  AlertTriangle,
  CircleAlert,
  Clock,
  Plus,
  Search,
  X,
  Loader2,
} from "lucide-react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import StockOperationForm from "@/components/stock/StockOperationForm";

import { getInventory } from "@/lib/inventory";
import {
  getStockTransactions,
  performStockOperation,
} from "@/lib/stock";

const formatDate = (timestamp) => {
  if (!timestamp) return "—";

  const date =
    typeof timestamp.toDate === "function"
      ? timestamp.toDate()
      : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
};

const operationLabels = {
  receive: "Stock Received",
  issue: "Stock Issued",
  adjust: "Stock Adjusted",
};

const operationStyles = {
  receive:
    "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400",
  issue:
    "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
  adjust:
    "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
};

function StockPageContent() {
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [operationLoading, setOperationLoading] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [inventoryData, transactionData] = await Promise.all([
        getInventory(),
        getStockTransactions(),
      ]);

      setInventory(inventoryData);
      setTransactions(transactionData);
    } catch (err) {
      console.error("Unable to load stock data:", err);
      setError(err.message || "Unable to load stock information.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const totalUnits = inventory.reduce(
      (total, item) => total + (Number(item.quantity) || 0),
      0
    );

    const lowStock = inventory.filter(
      (item) =>
        item.quantity > 0 &&
        item.quantity <= item.reorderLevel
    ).length;

    const outOfStock = inventory.filter(
      (item) => item.quantity === 0
    ).length;

    return {
      totalRecords: inventory.length,
      totalUnits,
      lowStock,
      outOfStock,
    };
  }, [inventory]);

  const filteredTransactions = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return transactions.filter((item) => {
      const matchesSearch =
        !searchTerm ||
        item.productName?.toLowerCase().includes(searchTerm) ||
        item.sku?.toLowerCase().includes(searchTerm) ||
        item.warehouseName?.toLowerCase().includes(searchTerm) ||
        item.reason?.toLowerCase().includes(searchTerm) ||
        item.performedByEmail?.toLowerCase().includes(searchTerm);

      const matchesFilter =
        selectedFilter === "all" ||
        item.type === selectedFilter;

      return matchesSearch && matchesFilter;
    });
  }, [transactions, search, selectedFilter]);

  const handleOperation = async (data) => {
    try {
      setOperationLoading(true);
      setError("");
      setSuccess("");

      const result = await performStockOperation(data);

      setSuccess(result.message);
      setShowForm(false);

      await loadData();
    } catch (err) {
      console.error("Stock operation failed:", err);
      setError(err.message || "Unable to complete stock operation.");
    } finally {
      setOperationLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Stock Operations
          </h1>

          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage incoming stock, outgoing stock, and inventory adjustments.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(true);
            setError("");
            setSuccess("");
          }}
          disabled={loading || inventory.length === 0}
          className="flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          <Plus size={18} />
          New Stock Operation
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
          <p>{error}</p>

          <button onClick={() => setError("")}>
            <X size={18} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400">
          <p>{success}</p>

          <button onClick={() => setSuccess("")}>
            <X size={18} />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Inventory Records"
          value={stats.totalRecords}
          icon={Boxes}
          color="cyan"
        />

        <StatCard
          title="Total Units"
          value={stats.totalUnits}
          icon={Package}
          color="blue"
        />

        <StatCard
          title="Low Stock"
          value={stats.lowStock}
          icon={AlertTriangle}
          color="orange"
        />

        <StatCard
          title="Out of Stock"
          value={stats.outOfStock}
          icon={CircleAlert}
          color="red"
        />
      </div>

      {/* Inventory availability */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Inventory Availability
          </h2>

          <p className="text-sm text-gray-500 dark:text-gray-400">
            Current stock quantities across your warehouses.
          </p>
        </div>

        {loading ? (
          <LoadingState />
        ) : inventory.length === 0 ? (
          <EmptyState message="No inventory records found. Create inventory records before performing stock operations." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Warehouse</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>

              <tbody>
                {inventory.map((item) => {
                  const isOut = item.quantity === 0;
                  const isLow =
                    item.quantity > 0 &&
                    item.quantity <= item.reorderLevel;

                  return (
                    <tr
                      key={item.id}
                      className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                    >
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                        {item.productName}
                      </td>

                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                        {item.sku || "—"}
                      </td>

                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {item.warehouseName}
                      </td>

                      <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">
                        {item.quantity} {item.unit}
                      </td>

                      <td className="px-4 py-3">
                        <StockStatus
                          status={
                            isOut
                              ? "Out of Stock"
                              : isLow
                                ? "Low Stock"
                                : "In Stock"
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Transaction history */}
      <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Transaction History
            </h2>

            <p className="text-sm text-gray-500 dark:text-gray-400">
              Showing your latest 100 stock transactions.
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {/* Search and filter */}
        <div className="mb-5 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, SKU, warehouse, or reason..."
              className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-cyan-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </div>

          <select
            value={selectedFilter}
            onChange={(event) => setSelectedFilter(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-cyan-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          >
            <option value="all">All Operations</option>
            <option value="receive">Received</option>
            <option value="issue">Issued</option>
            <option value="adjust">Adjusted</option>
          </select>
        </div>

        {loading ? (
          <LoadingState />
        ) : filteredTransactions.length === 0 ? (
          <EmptyState message="No stock transactions found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  <th className="px-4 py-3 font-medium">Operation</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Warehouse</th>
                  <th className="px-4 py-3 font-medium">Change</th>
                  <th className="px-4 py-3 font-medium">Before / After</th>
                  <th className="px-4 py-3 font-medium">Performed By</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>

              <tbody>
                {filteredTransactions.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                  >
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                          operationStyles[item.type] ||
                          "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {operationLabels[item.type] || item.type}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {item.productName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {item.sku}
                      </p>
                    </td>

                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.warehouseName}
                    </td>

                    <td
                      className={`px-4 py-3 font-semibold ${
                        item.change > 0
                          ? "text-green-600"
                          : "text-red-500"
                      }`}
                    >
                      {item.change > 0 ? "+" : ""}
                      {item.change}
                    </td>

                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                      {item.previousQuantity} → {item.newQuantity}
                    </td>

                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      {item.performedByEmail || item.performedBy}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-gray-500 dark:text-gray-400">
                      {formatDate(item.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Operation form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  New Stock Operation
                </h2>

                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Choose an operation and provide its details.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                disabled={operationLoading}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X size={20} />
              </button>
            </div>

            <StockOperationForm
              inventory={inventory}
              loading={operationLoading}
              onSubmit={handleOperation}
              onCancel={() => setShowForm(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }) {
  const colors = {
    cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
    orange: "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
    red: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
            {value.toLocaleString()}
          </p>
        </div>

        <div className={`rounded-xl p-3 ${colors[color]}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

function StockStatus({ status }) {
  const styles = {
    "In Stock":
      "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400",
    "Low Stock":
      "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400",
    "Out of Stock":
      "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
      <Loader2 size={18} className="animate-spin" />
      Loading stock information...
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="py-12 text-center">
      <Clock size={28} className="mx-auto mb-3 text-gray-400" />
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {message}
      </p>
    </div>
  );
}

export default function StockPage() {
  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <StockPageContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
