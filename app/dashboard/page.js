
"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Package,
  RefreshCw,
  Tags,
  Warehouse,
  Users,
} from "lucide-react";

import {
  collection,
  getDocs,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

import StatCard from "@/components/ui/StatCard";
import PageHeader from "@/components/ui/PageHeader";

import { useAuth } from "@/components/providers/AuthProvider";

export default function DashboardPage() {
  const { profile } = useAuth();

  const [dashboardData, setDashboardData] = useState({
    products: [],
    warehouses: [],
    categories: [],
    inventory: [],
    transactions: [],
    staff: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const displayName =
    profile?.displayName ||
    profile?.name ||
    "there";

  const isAdmin = profile?.role === "admin";

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const [
        productsSnapshot,
        warehousesSnapshot,
        categoriesSnapshot,
        inventorySnapshot,
        transactionsSnapshot,
        usersSnapshot,
      ] = await Promise.all([
        getDocs(collection(db, "products")),
        getDocs(collection(db, "warehouses")),
        getDocs(collection(db, "categories")),
        getDocs(collection(db, "inventory")),
        getDocs(collection(db, "stockTransactions")),

        // Staff users cannot read the entire users collection.
        isAdmin
          ? getDocs(collection(db, "users"))
          : Promise.resolve(null),
      ]);

      const mapSnapshot = (snapshot) =>
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

      const users = usersSnapshot
        ? mapSnapshot(usersSnapshot)
        : [];

      setDashboardData({
        products: mapSnapshot(productsSnapshot),
        warehouses: mapSnapshot(warehousesSnapshot),
        categories: mapSnapshot(categoriesSnapshot),
        inventory: mapSnapshot(inventorySnapshot),
        transactions: mapSnapshot(transactionsSnapshot),
        staff: users.filter(
          (user) =>
            user.role === "staff" &&
            user.status === "active"
        ),
      });
    } catch (err) {
      console.error("Dashboard loading error:", err);

      setError(
        "Unable to load dashboard data. Please check your connection and permissions."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile?.role) {
      loadDashboard();
    }
  }, [profile?.role]);

  const statistics = useMemo(() => {
    const activeProducts = dashboardData.products.filter(
      (item) => item.status === "active"
    );

    const activeWarehouses = dashboardData.warehouses.filter(
      (item) => item.status === "active"
    );

    const activeCategories = dashboardData.categories.filter(
      (item) => item.status === "active"
    );

    const totalUnits = dashboardData.inventory.reduce(
      (total, item) =>
        total + (Number(item.quantity) || 0),
      0
    );

    const outOfStock = dashboardData.inventory.filter(
      (item) => Number(item.quantity) <= 0
    );

    const lowStock = dashboardData.inventory.filter(
      (item) => {
        const quantity = Number(item.quantity) || 0;
        const reorderLevel = Number(item.reorderLevel) || 0;

        return (
          quantity > 0 &&
          quantity <= reorderLevel
        );
      }
    );

    const inStock = dashboardData.inventory.filter(
      (item) => {
        const quantity = Number(item.quantity) || 0;
        const reorderLevel = Number(item.reorderLevel) || 0;

        return quantity > reorderLevel;
      }
    );

    const totalRecords = dashboardData.inventory.length;

    const percentage = (count) =>
      totalRecords
        ? Math.round((count / totalRecords) * 100)
        : 0;

    return {
      products: activeProducts.length,
      warehouses: activeWarehouses.length,
      categories: activeCategories.length,
      staff: dashboardData.staff.length,
      totalUnits,
      lowStock: lowStock.length,
      outOfStock: outOfStock.length,
      inStock: inStock.length,
      inStockPercentage: percentage(inStock.length),
      lowStockPercentage: percentage(lowStock.length),
      outOfStockPercentage: percentage(outOfStock.length),
    };
  }, [dashboardData]);

  const recentProducts = useMemo(() => {
    return [...dashboardData.products]
      .sort(
        (a, b) =>
          getTimestamp(b.createdAt) -
          getTimestamp(a.createdAt)
      )
      .slice(0, 5);
  }, [dashboardData.products]);

  const recentTransactions = useMemo(() => {
    return [...dashboardData.transactions]
      .sort(
        (a, b) =>
          getTimestamp(b.createdAt) -
          getTimestamp(a.createdAt)
      )
      .slice(0, 5);
  }, [dashboardData.transactions]);

  const attentionItems = useMemo(() => {
    return dashboardData.inventory
      .filter((item) => {
        const quantity = Number(item.quantity) || 0;
        const reorderLevel = Number(item.reorderLevel) || 0;

        return quantity <= reorderLevel;
      })
      .sort(
        (a, b) =>
          Number(a.quantity) - Number(b.quantity)
      )
      .slice(0, 5);
  }, [dashboardData.inventory]);

  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <div className="space-y-8">

          <PageHeader
            eyebrow="Overview"
            title={`Welcome back, ${displayName}`}
            description="Here's what's happening with your warehouse operations."
            action={
              <button
                onClick={loadDashboard}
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
              <div>
                <p className="font-semibold">Dashboard error</p>
                <p className="mt-1">{error}</p>
              </div>
            </div>
          )}

          {/* Business Overview */}
          <section>
            <SectionHeading
              title="Business Overview"
              description="Live information from your warehouse database."
            />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Products"
                value={loading ? "..." : statistics.products}
                icon={Package}
                description="Active products"
              />

              <StatCard
                title="Total Warehouses"
                value={loading ? "..." : statistics.warehouses}
                icon={Warehouse}
                description="Active warehouses"
              />

              <StatCard
                title="Categories"
                value={loading ? "..." : statistics.categories}
                icon={Tags}
                description="Active categories"
              />

              {isAdmin && (
                <StatCard
                  title="Staff Members"
                  value={loading ? "..." : statistics.staff}
                  icon={Users}
                  description="Active staff accounts"
                />
              )}
            </div>
          </section>

          {/* Inventory Summary */}
          <section>
            <SectionHeading
              title="Inventory Summary"
              description="Current stock levels across all warehouses."
            />

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="Total Stock Units"
                value={
                  loading
                    ? "..."
                    : statistics.totalUnits.toLocaleString()
                }
                icon={Boxes}
                description="Combined available units"
              />

              <StatCard
                title="Low Stock Records"
                value={loading ? "..." : statistics.lowStock}
                icon={AlertTriangle}
                description="At or below reorder level"
              />

              <StatCard
                title="Out of Stock"
                value={loading ? "..." : statistics.outOfStock}
                icon={ClipboardList}
                description="Inventory records with zero units"
              />
            </div>
          </section>

          {/* Stock Status */}
          <section className="grid gap-6 xl:grid-cols-2">

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <SectionHeading
                title="Stock Distribution"
                description="Distribution by inventory record."
              />

              {loading ? (
                <LoadingMessage />
              ) : (
                <div className="mt-7 space-y-6">
                  <StockProgress
                    label="In Stock"
                    count={statistics.inStock}
                    percentage={statistics.inStockPercentage}
                    color="bg-emerald-500"
                  />

                  <StockProgress
                    label="Low Stock"
                    count={statistics.lowStock}
                    percentage={statistics.lowStockPercentage}
                    color="bg-amber-500"
                  />

                  <StockProgress
                    label="Out of Stock"
                    count={statistics.outOfStock}
                    percentage={statistics.outOfStockPercentage}
                    color="bg-red-500"
                  />

                  <p className="text-xs text-slate-400">
                    Percentages are calculated from{" "}
                    {dashboardData.inventory.length} inventory records.
                  </p>
                </div>
              )}
            </div>

            {/* Stock Attention */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Stock Attention
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Inventory requiring attention.
                  </p>
                </div>

                <AlertTriangle
                  size={21}
                  className="text-amber-500"
                />
              </div>

              {loading ? (
                <LoadingMessage />
              ) : attentionItems.length === 0 ? (
                <EmptyMessage message="All inventory records are above their reorder levels." />
              ) : (
                <div className="space-y-3">
                  {attentionItems.map((item) => {
                    const quantity = Number(item.quantity) || 0;
                    const isOutOfStock = quantity <= 0;

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {item.productName || "Unnamed product"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {item.warehouseName || "Unknown warehouse"}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`text-sm font-bold ${
                              isOutOfStock
                                ? "text-red-600"
                                : "text-amber-600"
                            }`}
                          >
                            {quantity} {item.unit || "units"}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            Reorder: {item.reorderLevel ?? 0}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Recent Products and Activity */}
          <section className="grid gap-6 xl:grid-cols-2">

            {/* Recent Products */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Recent Products
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Latest products added to WareFlow.
                  </p>
                </div>

                <Package
                  size={20}
                  className="text-cyan-600 dark:text-cyan-400"
                />
              </div>

              {loading ? (
                <LoadingMessage />
              ) : recentProducts.length === 0 ? (
                <EmptyMessage message="No products have been added yet." />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentProducts.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 p-5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {product.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {product.sku}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm text-slate-700 dark:text-slate-300">
                          {product.categoryName || "Uncategorized"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(product.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Recent Activity
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Latest stock operations.
                  </p>
                </div>

                <Activity
                  size={20}
                  className="text-cyan-600 dark:text-cyan-400"
                />
              </div>

              {loading ? (
                <LoadingMessage />
              ) : recentTransactions.length === 0 ? (
                <EmptyMessage message="No stock operations have been recorded yet." />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentTransactions.map((transaction) => (
                    <TransactionItem
                      key={transaction.id}
                      transaction={transaction}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}

// Section heading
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

// Stock progress bar
function StockProgress({ label, count, percentage, color }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>

        <span className="text-sm font-semibold text-slate-900 dark:text-white">
          {count} ({percentage}%)
        </span>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// Recent stock transaction
function TransactionItem({ transaction }) {
  const isReceive = transaction.type === "receive";
  const isIssue = transaction.type === "issue";

  const Icon = isReceive
    ? ArrowDownRight
    : isIssue
      ? ArrowUpRight
      : RefreshCw;

  const iconStyle = isReceive
    ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
    : isIssue
      ? "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400"
      : "bg-cyan-50 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-400";

  const change = Number(transaction.change) || 0;

  return (
    <div className="flex items-start gap-3 p-5">
      <div className={`rounded-lg p-2 ${iconStyle}`}>
        <Icon size={17} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold capitalize text-slate-900 dark:text-white">
            {transaction.type || "Stock operation"}
          </p>

          <span
            className={`shrink-0 text-sm font-bold ${
              change > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : change < 0
                  ? "text-red-600 dark:text-red-400"
                  : "text-slate-500"
            }`}
          >
            {change > 0 ? "+" : ""}
            {change}
          </span>
        </div>

        <p className="mt-1 truncate text-xs text-slate-600 dark:text-slate-300">
          {transaction.productName || "Unknown product"} ·{" "}
          {transaction.warehouseName || "Unknown warehouse"}
        </p>

        <p className="mt-1 text-xs text-slate-400">
          {transaction.performedByEmail || "Unknown user"} ·{" "}
          {formatDate(transaction.createdAt)}
        </p>

        {transaction.reason && (
          <p className="mt-2 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
            Reason: {transaction.reason}
          </p>
        )}
      </div>
    </div>
  );
}

// Loading state
function LoadingMessage() {
  return (
    <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
      <RefreshCw size={16} className="animate-spin" />
      Loading data...
    </div>
  );
}

// Empty state
function EmptyMessage({ message }) {
  return (
    <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
      {message}
    </div>
  );
}

// Convert Firestore timestamp to milliseconds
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

// Format Firestore timestamp
function formatDate(value) {
  const timestamp = getTimestamp(value);

  if (!timestamp) return "Date unavailable";

  return new Date(timestamp).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
