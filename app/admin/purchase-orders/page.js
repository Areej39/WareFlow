
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  ShoppingCart,
  Package,
  Clock,
  CheckCircle2,
  Truck,
  Search,
  X,
  Ban,
  XCircle,
} from "lucide-react";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PurchaseOrderForm from "@/components/purchase-orders/PurchaseOrderForm";
import PurchaseOrderReceiveForm from "@/components/purchase-orders/PurchaseOrderReceiveForm";

import {
  getPurchaseOrders,
  markPurchaseOrderAsOrdered,
  cancelPurchaseOrder,
} from "@/lib/purchase-order";

import { getSuppliers } from "@/lib/supplier";
import { getWarehouses } from "@/lib/warehouse";
import { getProducts } from "@/lib/product";

const statusOptions = [
  "all",
  "draft",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
];

const statusStyles = {
  draft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  ordered: "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  partially_received:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  received:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  cancelled:
    "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300",
};

function formatStatus(status) {
  return (status || "draft")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(timestamp) {
  if (!timestamp) return "—";

  const date = timestamp?.toDate
    ? timestamp.toDate()
    : new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatAmount(amount) {
  return Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function PurchaseOrdersContent() {
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [
        purchaseOrderData,
        supplierData,
        warehouseData,
        productData,
      ] = await Promise.all([
        getPurchaseOrders(),
        getSuppliers(),
        getWarehouses(),
        getProducts(),
      ]);

      setOrders(purchaseOrderData);
      setSuppliers(supplierData);
      setWarehouses(warehouseData);
      setProducts(productData);
    } catch (err) {
      console.error("Purchase Orders loading error:", err);
      setError(err.message || "Unable to load purchase orders.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !normalizedSearch ||
        order.orderNumber?.toLowerCase().includes(normalizedSearch) ||
        order.supplierName?.toLowerCase().includes(normalizedSearch) ||
        order.warehouseName?.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "all" || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(() => ({
    total: orders.length,
    drafts: orders.filter((order) => order.status === "draft").length,
    ordered: orders.filter((order) => order.status === "ordered").length,
    partiallyReceived: orders.filter(
      (order) => order.status === "partially_received"
    ).length,
    received: orders.filter((order) => order.status === "received").length,
    cancelled: orders.filter((order) => order.status === "cancelled").length,
  }), [orders]);

  const handleCreated = async () => {
    setShowForm(false);
    await loadData(true);
  };

  const handleMarkAsOrdered = async (order) => {
    const confirmed = window.confirm(
      `Are you sure you want to mark ${order.orderNumber} as ordered?\n\nThis confirms that the purchase order has been placed with the supplier. Inventory quantities will not change yet.`
    );

    if (!confirmed) return;

    setUpdatingOrderId(order.id);
    setError("");

    try {
      await markPurchaseOrderAsOrdered(order.id);
      await loadData(true);
    } catch (err) {
      console.error("Mark purchase order as ordered error:", err);
      setError(err.message || "Unable to confirm this purchase order.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleCancelOrder = async (order) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel ${order.orderNumber}?\n\nThis action cannot be undone. Only draft or ordered purchase orders can be cancelled. Inventory will not be changed.`
    );

    if (!confirmed) return;

    setUpdatingOrderId(order.id);
    setError("");

    try {
      await cancelPurchaseOrder(order.id);
      await loadData(true);
    } catch (err) {
      console.error("Cancel purchase order error:", err);
      setError(err.message || "Unable to cancel this purchase order.");
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleReceiveSuccess = async () => {
    setSelectedOrder(null);
    await loadData(true);
  };

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Purchase Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage supplier orders and track incoming stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedOrder(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700"
          >
            <Plus size={17} />
            Create Purchase Order
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => loadData(true)}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {[
          {
            label: "Total Orders",
            value: stats.total,
            icon: ShoppingCart,
            color: "text-cyan-600",
            bg: "bg-cyan-50 dark:bg-cyan-950/40",
          },
          {
            label: "Drafts",
            value: stats.drafts,
            icon: Package,
            color: "text-slate-600",
            bg: "bg-slate-100 dark:bg-slate-800",
          },
          {
            label: "Ordered",
            value: stats.ordered,
            icon: Truck,
            color: "text-blue-600",
            bg: "bg-blue-50 dark:bg-blue-950/40",
          },
          {
            label: "Partially Received",
            value: stats.partiallyReceived,
            icon: Clock,
            color: "text-amber-600",
            bg: "bg-amber-50 dark:bg-amber-950/40",
          },
          {
            label: "Received",
            value: stats.received,
            icon: CheckCircle2,
            color: "text-emerald-600",
            bg: "bg-emerald-50 dark:bg-emerald-950/40",
          },
          {
            label: "Cancelled",
            value: stats.cancelled,
            icon: Ban,
            color: "text-red-600",
            bg: "bg-red-50 dark:bg-red-950/40",
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {stat.label}
                </p>
                <div className={`rounded-lg p-2 ${stat.bg}`}>
                  <Icon size={17} className={stat.color} />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Create purchase order form */}
      {showForm && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Create Purchase Order
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Create a new draft order for your supplier.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Close form"
            >
              <X size={19} />
            </button>
          </div>

          <PurchaseOrderForm
            suppliers={suppliers}
            warehouses={warehouses}
            products={products}
            onSuccess={handleCreated}
            onCancel={() => setShowForm(false)}
          />
        </section>
      )}

      {/* Receive items form */}
      {selectedOrder && (
        <section className="rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm dark:border-cyan-900/60 dark:bg-slate-900 sm:p-6">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Receive Purchase Order
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Record the quantities that actually arrived.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label="Close receiving form"
            >
              <X size={19} />
            </button>
          </div>

          <PurchaseOrderReceiveForm
            order={selectedOrder}
            onSuccess={handleReceiveSuccess}
            onCancel={() => setSelectedOrder(null)}
          />
        </section>
      )}

      {/* Search and filters */}
      <section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order number, supplier, warehouse..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status === "all" ? "All Statuses" : formatStatus(status)}
              </option>
            ))}
          </select>
        </div>

        {/* Orders table */}
        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
            <RefreshCw size={18} className="animate-spin" />
            Loading purchase orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-16 text-center">
            <div className="rounded-2xl bg-cyan-50 p-4 dark:bg-cyan-950/40">
              <ShoppingCart
                size={30}
                className="text-cyan-600 dark:text-cyan-400"
              />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900 dark:text-white">
              {orders.length === 0
                ? "No purchase orders yet"
                : "No matching purchase orders"}
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              {orders.length === 0
                ? "Create your first purchase order to start tracking incoming stock."
                : "Try changing your search or status filter."}
            </p>

            {orders.length === 0 && (
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700"
              >
                <Plus size={16} />
                Create Purchase Order
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1250px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Order Number</th>
                    <th className="px-5 py-4 font-semibold">Supplier</th>
                    <th className="px-5 py-4 font-semibold">Warehouse</th>
                    <th className="px-5 py-4 font-semibold">Items</th>
                    <th className="px-5 py-4 font-semibold">Total</th>
                    <th className="px-5 py-4 font-semibold">Date</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="min-w-[320px] px-5 py-4 font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrders.map((order) => {
                    const isUpdating = updatingOrderId === order.id;

                    const canReceive =
                      order.status === "ordered" ||
                      order.status === "partially_received";

                    const canCancel =
                      order.status === "draft" ||
                      order.status === "ordered";

                    return (
                      <tr
                        key={order.id}
                        className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <td className="px-5 py-4">
                          <span className="whitespace-nowrap font-semibold text-cyan-700 dark:text-cyan-400">
                            {order.orderNumber || "—"}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-slate-700 dark:text-slate-200">
                          {order.supplierName || "—"}
                        </td>

                        <td className="px-5 py-4 text-slate-700 dark:text-slate-200">
                          {order.warehouseName || "—"}
                        </td>

                        <td className="px-5 py-4 tabular-nums text-slate-600 dark:text-slate-300">
                          {order.items?.length || 0}
                        </td>

                        <td className="px-5 py-4 font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatAmount(order.totalAmount)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-500 dark:text-slate-400">
                          {formatDate(order.createdAt)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                              statusStyles[order.status] || statusStyles.draft
                            }`}
                          >
                            {formatStatus(order.status)}
                          </span>
                        </td>

                        {/* Horizontal actions */}
                        <td className="min-w-[320px] px-5 py-4 align-middle">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/purchase-orders/${order.id}`}
                              className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              View Details
                            </Link>

                            {order.status === "draft" && (
                              <button
                                type="button"
                                onClick={() => handleMarkAsOrdered(order)}
                                disabled={updatingOrderId !== null}
                                className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {isUpdating ? "Updating..." : "Mark as Ordered"}
                              </button>
                            )}

                            {canReceive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowForm(false);
                                  setSelectedOrder(order);
                                }}
                                disabled={updatingOrderId !== null}
                                className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100 disabled:opacity-60 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-300 dark:hover:bg-cyan-950"
                              >
                                Receive Items
                              </button>
                            )}

                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(order)}
                                disabled={updatingOrderId !== null}
                                className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
                              >
                                {isUpdating ? (
                                  <RefreshCw size={13} className="animate-spin" />
                                ) : (
                                  <XCircle size={13} />
                                )}
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Showing {filteredOrders.length} of {orders.length} purchase orders
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default function PurchaseOrdersPage() {
  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <PurchaseOrdersContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
