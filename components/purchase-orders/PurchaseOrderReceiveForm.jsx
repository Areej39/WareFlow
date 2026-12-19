
"use client";

import { useMemo, useState } from "react";
import { Loader2, PackageCheck, X } from "lucide-react";

import { receivePurchaseOrderItems } from "@/lib/purchase-order";

export default function PurchaseOrderReceiveForm({
  order,
  onSuccess,
  onCancel,
}) {
  const [quantities, setQuantities] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Safely calculate the quantities that are still pending.
  const pendingItems = useMemo(() => {
    return (order?.items || [])
      .map((item) => {
        const ordered = Number(item.orderedQuantity) || 0;
        const received = Number(item.receivedQuantity) || 0;

        return {
          ...item,
          pendingQuantity: Math.max(0, ordered - received),
        };
      })
      .filter((item) => item.pendingQuantity > 0);
  }, [order]);

  // Prepare the quantities selected by the user.
  const selectedItems = pendingItems
    .map((item) => ({
      productId: item.productId,
      receivedQuantity: Number(quantities[item.productId]) || 0,
    }))
    .filter((item) => item.receivedQuantity > 0);

  const totalUnits = selectedItems.reduce(
    (total, item) => total + item.receivedQuantity,
    0
  );

  const handleQuantityChange = (productId, value, maxQuantity) => {
    if (value === "") {
      setQuantities((previous) => ({
        ...previous,
        [productId]: "",
      }));
      return;
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 0) return;

    setQuantities((previous) => ({
      ...previous,
      [productId]: Math.min(parsed, maxQuantity),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    // Prevent submission without a valid purchase order.
    if (!order?.id) {
      setError(
        "Purchase order information is missing. Please close and reopen the order."
      );
      return;
    }

    if (selectedItems.length === 0) {
      setError("Enter a received quantity for at least one product.");
      return;
    }

    // Validate quantities again before sending them to the API.
    const invalidItem = selectedItems.find((selected) => {
      const item = pendingItems.find(
        (pending) => pending.productId === selected.productId
      );

      return (
        !item ||
        !Number.isSafeInteger(selected.receivedQuantity) ||
        selected.receivedQuantity <= 0 ||
        selected.receivedQuantity > item.pendingQuantity
      );
    });

    if (invalidItem) {
      setError(
        "Please enter valid quantities within the pending amounts."
      );
      return;
    }

    const confirmed = window.confirm(
      `Confirm receipt of ${totalUnits} unit(s) for ${
        order.orderNumber || "this purchase order"
      }?\n\nInventory quantities will increase by the amounts entered.`
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      await receivePurchaseOrderItems(order.id, selectedItems);

      await onSuccess?.();
    } catch (err) {
      console.error("Receive purchase order error:", err);
      setError(err.message || "Unable to receive purchase order items.");
    } finally {
      setLoading(false);
    }
  };

  // Important: never render the form without a valid order.
  if (!order || !Array.isArray(order.items)) {
    return null;
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PackageCheck
              size={21}
              className="text-cyan-600 dark:text-cyan-400"
            />

            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Receive Purchase Order
            </h2>
          </div>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {order.orderNumber || "Purchase Order"} ·{" "}
            {order.supplierName || "Unknown supplier"}
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close receive form"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-60 dark:text-slate-400 dark:hover:bg-slate-700"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Information */}
      <div className="rounded-lg bg-cyan-50 p-3 text-sm text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-300">
        Enter the quantities that have physically arrived at{" "}
        <strong>
          {order.warehouseName || "the selected warehouse"}
        </strong>
        . Only the quantities entered here will be added to inventory.
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/20 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Pending products */}
      {pendingItems.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-700/40 dark:text-slate-300">
          There are no pending quantities for this purchase order.
        </p>
      ) : (
        <div className="space-y-3">
          {pendingItems.map((item) => (
            <div
              key={item.productId}
              className="grid gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-[1fr_140px]"
            >
              <div>
                <p className="font-medium text-slate-900 dark:text-white">
                  {item.productName || "Unknown product"}
                </p>

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  SKU: {item.sku || "—"}
                </p>

                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                  Ordered: {item.orderedQuantity} · Already received:{" "}
                  {item.receivedQuantity || 0}
                </p>

                <p className="mt-1 text-sm font-medium text-amber-600 dark:text-amber-400">
                  Pending: {item.pendingQuantity}
                </p>
              </div>

              <div>
                <label
                  htmlFor={`receive-${item.productId}`}
                  className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Receive quantity
                </label>

                <input
                  id={`receive-${item.productId}`}
                  type="number"
                  min="0"
                  max={item.pendingQuantity}
                  step="1"
                  value={quantities[item.productId] ?? ""}
                  onChange={(event) =>
                    handleQuantityChange(
                      item.productId,
                      event.target.value,
                      item.pendingQuantity
                    )
                  }
                  disabled={loading}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Total and actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total units being received
          </p>

          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalUnits}
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              pendingItems.length === 0 ||
              selectedItems.length === 0
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Receiving...
              </>
            ) : (
              <>
                <PackageCheck size={17} />
                Confirm Received Items
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
