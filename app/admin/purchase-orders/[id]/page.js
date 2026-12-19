
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  RefreshCw,
  ShoppingCart,
  Package,
  Warehouse,
  Truck,
  CalendarDays,
  User,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { auth } from "@/lib/firebase";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

function formatDate(value) {
  if (!value) return "—";

  let date;

  if (typeof value.toDate === "function") {
    date = value.toDate();
  } else if (typeof value.seconds === "number") {
    date = new Date(value.seconds * 1000);
  } else if (typeof value._seconds === "number") {
    date = new Date(value._seconds * 1000);
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString();
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function getStatusStyle(status) {
  const styles = {
    draft: "bg-slate-100 text-slate-700 dark:bg-slate-700/40 dark:text-slate-300",
    ordered: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    partially_received:
      "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    received:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    cancelled:
      "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  };

  return styles[status] || styles.draft;
}

function formatStatus(status) {
  if (!status) return "Unknown";

  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function InfoCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-cyan-50 p-2.5 text-cyan-600 dark:bg-cyan-500/10 dark:text-cyan-400">
          <Icon size={19} />
        </div>

        <div className="min-w-0">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="truncate font-semibold text-slate-900 dark:text-white">
            {value || "—"}
          </p>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function PurchaseOrderDetailsContent() {
  const params = useParams();
  const id = params.id;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOrder = useCallback(async () => {
    if (!id) return;

    try {
      setLoading(true);
      setError("");

      const user = auth.currentUser;

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const token = await user.getIdToken();

      const response = await fetch(`/api/purchase-orders/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load purchase order details."
        );
      }

      setOrder(data.order);
    } catch (err) {
      console.error("Purchase order details error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
          <Loader2 className="animate-spin" size={22} />
          <span>Loading purchase order...</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-5">
        <Link
          href="/admin/purchase-orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-cyan-600 hover:text-cyan-700 dark:text-cyan-400"
        >
          <ArrowLeft size={17} />
          Back to Purchase Orders
        </Link>

        <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900/50 dark:bg-red-950/20">
          <div className="flex items-center gap-3 text-red-700 dark:text-red-400">
            <AlertCircle size={21} />
            <p className="font-medium">
              {error || "Purchase order not found."}
            </p>
          </div>

          <button
            onClick={loadOrder}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const items = Array.isArray(order.items) ? order.items : [];

  const totalOrdered = items.reduce(
    (sum, item) => sum + (Number(item.orderedQuantity) || 0),
    0
  );

  const totalReceived = items.reduce(
    (sum, item) => sum + (Number(item.receivedQuantity) || 0),
    0
  );

  const totalPending = items.reduce(
    (sum, item) =>
      sum +
      Math.max(
        0,
        (Number(item.orderedQuantity) || 0) -
          (Number(item.receivedQuantity) || 0)
      ),
    0
  );

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/admin/purchase-orders"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-cyan-600 hover:text-cyan-700 dark:text-cyan-400"
          >
            <ArrowLeft size={17} />
            Back to Purchase Orders
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {order.orderNumber || "Purchase Order"}
            </h1>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                order.status
              )}`}
            >
              {formatStatus(order.status)}
            </span>
          </div>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Purchase order details and receiving progress
          </p>
        </div>

        <button
          onClick={loadOrder}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Main information */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <InfoCard
          icon={Truck}
          label="Supplier"
          value={order.supplierName}
          description="Supplier for this purchase order"
        />

        <InfoCard
          icon={Warehouse}
          label="Warehouse"
          value={order.warehouseName}
          description="Destination warehouse"
        />

        <InfoCard
          icon={ShoppingCart}
          label="Total Order Value"
          value={formatCurrency(order.totalAmount)}
          description={`${items.length} product(s)`}
        />
      </div>

      {/* Receiving progress */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Receiving Progress
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Total Ordered
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {totalOrdered}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Total Received
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {totalReceived}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Total Pending
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
              {totalPending}
            </p>
          </div>
        </div>

        {totalOrdered > 0 && (
          <>
            <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-cyan-500 transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    (totalReceived / totalOrdered) * 100
                  )}%`,
                }}
              />
            </div>

            <p className="mt-2 text-right text-xs text-slate-500 dark:text-slate-400">
              {Math.round((totalReceived / totalOrdered) * 100)}% received
            </p>
          </>
        )}
      </section>

      {/* Products table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
          <Package size={19} className="text-cyan-600 dark:text-cyan-400" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Ordered Products
          </h2>
        </div>

        {items.length === 0 ? (
          <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
            This purchase order has no products.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-700/40 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Product</th>
                  <th className="px-5 py-3 font-semibold">SKU</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Unit Cost
                  </th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Ordered
                  </th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Received
                  </th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Pending
                  </th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Line Total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {items.map((item, index) => {
                  const ordered = Number(item.orderedQuantity) || 0;
                  const received = Number(item.receivedQuantity) || 0;
                  const pending = Math.max(0, ordered - received);

                  return (
                    <tr key={item.productId || index}>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {item.productName || "Unnamed product"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          Unit: {item.unit || "—"}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                        {item.sku || "—"}
                      </td>

                      <td className="px-5 py-4 text-right text-slate-600 dark:text-slate-300">
                        {formatCurrency(item.unitCost)}
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-slate-900 dark:text-white">
                        {ordered}
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-emerald-600 dark:text-emerald-400">
                        {received}
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-amber-600 dark:text-amber-400">
                        {pending}
                      </td>

                      <td className="px-5 py-4 text-right font-medium text-slate-900 dark:text-white">
                        {formatCurrency(item.lineTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot className="border-t border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-700/30">
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-4 text-right font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Total Amount
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                    {formatCurrency(order.totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Notes */}
      {order.notes && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
          <h2 className="mb-2 font-semibold text-slate-900 dark:text-white">
            Order Notes
          </h2>
          <p className="whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
            {order.notes}
          </p>
        </section>
      )}

      {/* Timeline and users */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
          Order Information
        </h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex gap-3">
            <CalendarDays
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Created
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                {formatDate(order.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <CalendarDays
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ordered
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                {formatDate(order.orderedAt)}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <CalendarDays
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Last Received
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                {formatDate(order.lastReceivedAt || order.receivedAt)}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <User
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Created By
              </p>
              <p className="mt-1 break-all text-sm font-medium text-slate-900 dark:text-white">
                {order.createdByEmail || "—"}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <User
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ordered By
              </p>
              <p className="mt-1 break-all text-sm font-medium text-slate-900 dark:text-white">
                {order.orderedByEmail || "—"}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <User
              size={19}
              className="mt-0.5 text-cyan-600 dark:text-cyan-400"
            />
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Last Received By
              </p>
              <p className="mt-1 break-all text-sm font-medium text-slate-900 dark:text-white">
                {order.lastReceivedByEmail || "—"}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function PurchaseOrderDetailsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <PurchaseOrderDetailsContent />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
