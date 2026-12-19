
"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Loader2,
  ShoppingCart,
  AlertCircle,
  X,
} from "lucide-react";

import { createPurchaseOrder } from "@/lib/purchase-order";

function formatAmount(amount) {
  return Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PurchaseOrderForm({
  suppliers = [],
  warehouses = [],
  products = [],
  onSuccess,
  onCancel,
}) {
  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [notes, setNotes] = useState("");

  const [items, setItems] = useState([
    {
      rowId: 1,
      productId: "",
      orderedQuantity: "1",
      unitCost: "0",
    },
  ]);

  const [nextRowId, setNextRowId] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Only show active records.
  const activeSuppliers = useMemo(
    () => suppliers.filter((supplier) => supplier.status === "active"),
    [suppliers]
  );

  const activeWarehouses = useMemo(
    () => warehouses.filter((warehouse) => warehouse.status === "active"),
    [warehouses]
  );

  const activeProducts = useMemo(
    () => products.filter((product) => product.status === "active"),
    [products]
  );

  // Prevent selecting the same product more than once.
  const selectedProductIds = items
    .map((item) => item.productId)
    .filter(Boolean);

  // Calculate the estimated purchase order total.
  const totalAmount = items.reduce((total, item) => {
    const quantity = Number(item.orderedQuantity) || 0;
    const cost = Number(item.unitCost) || 0;

    return total + quantity * cost;
  }, 0);

  const updateItem = (rowId, field, value) => {
    setItems((previous) =>
      previous.map((item) =>
        item.rowId === rowId
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const addItem = () => {
    setItems((previous) => [
      ...previous,
      {
        rowId: nextRowId,
        productId: "",
        orderedQuantity: "1",
        unitCost: "0",
      },
    ]);

    setNextRowId((previous) => previous + 1);
  };

  const removeItem = (rowId) => {
    if (items.length === 1) {
      setError("A purchase order must contain at least one product.");
      return;
    }

    setItems((previous) =>
      previous.filter((item) => item.rowId !== rowId)
    );

    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }

    if (!warehouseId) {
      setError("Please select a warehouse.");
      return;
    }

    if (items.length === 0 || items.length > 100) {
      setError("A purchase order must contain between 1 and 100 products.");
      return;
    }

    const productIds = items.map((item) => item.productId);

    if (productIds.some((id) => !id)) {
      setError("Please select a product for every item.");
      return;
    }

    if (new Set(productIds).size !== productIds.length) {
      setError("The same product cannot be added more than once.");
      return;
    }

    const preparedItems = [];

    for (const item of items) {
      const quantity = Number(item.orderedQuantity);
      const unitCost = Number(item.unitCost);

      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        setError("Ordered quantities must be positive whole numbers.");
        return;
      }

      if (
        !Number.isFinite(unitCost) ||
        unitCost < 0 ||
        unitCost > 1000000000
      ) {
        setError("Please enter a valid unit cost.");
        return;
      }

      preparedItems.push({
        productId: item.productId,
        orderedQuantity: quantity,
        unitCost: Math.round(unitCost * 100) / 100,
      });
    }

    try {
      setLoading(true);

      await createPurchaseOrder({
        supplierId,
        warehouseId,
        notes: notes.trim(),
        items: preparedItems,
      });

      await onSuccess?.();
    } catch (err) {
      console.error("Create purchase order error:", err);

      setError(
        err.message || "Unable to create the purchase order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Error message */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Supplier and warehouse */}
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label
            htmlFor="po-supplier"
            className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Supplier <span className="text-red-500">*</span>
          </label>

          <select
            id="po-supplier"
            required
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
            disabled={loading}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">Select supplier</option>

            {activeSuppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.companyName}
              </option>
            ))}
          </select>

          {activeSuppliers.length === 0 && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              No active suppliers available. Add a supplier first.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="po-warehouse"
            className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Warehouse <span className="text-red-500">*</span>
          </label>

          <select
            id="po-warehouse"
            required
            value={warehouseId}
            onChange={(event) => setWarehouseId(event.target.value)}
            disabled={loading}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">Select warehouse</option>

            {activeWarehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
                {warehouse.code ? ` (${warehouse.code})` : ""}
              </option>
            ))}
          </select>

          {activeWarehouses.length === 0 && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
              No active warehouses available.
            </p>
          )}
        </div>
      </div>

      {/* Products heading */}
      <div className="border-t border-slate-200 pt-5 dark:border-slate-700">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">
              Products
            </h3>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add the products and quantities you want to order.
            </p>
          </div>

          <button
            type="button"
            onClick={addItem}
            disabled={loading || items.length >= 100}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-300 dark:hover:bg-cyan-950"
          >
            <Plus size={16} />
            Add Product
          </button>
        </div>

        {activeProducts.length === 0 && (
          <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
            No active products are available. Add or activate products first.
          </div>
        )}

        {/* Product rows */}
        <div className="space-y-4">
          {items.map((item, index) => {
            const selectedProduct = activeProducts.find(
              (product) => product.id === item.productId
            );

            const lineTotal =
              (Number(item.orderedQuantity) || 0) *
              (Number(item.unitCost) || 0);

            return (
              <div
                key={item.rowId}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Product {index + 1}
                  </p>

                  <button
                    type="button"
                    onClick={() => removeItem(item.rowId)}
                    disabled={loading || items.length === 1}
                    aria-label={`Remove product ${index + 1}`}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-950/30"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  {/* Product */}
                  <div className="md:col-span-3">
                    <label
                      htmlFor={`po-product-${item.rowId}`}
                      className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Product <span className="text-red-500">*</span>
                    </label>

                    <select
                      id={`po-product-${item.rowId}`}
                      required
                      value={item.productId}
                      onChange={(event) =>
                        updateItem(
                          item.rowId,
                          "productId",
                          event.target.value
                        )
                      }
                      disabled={loading}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value="">Select product</option>

                      {activeProducts.map((product) => {
                        const alreadySelected =
                          selectedProductIds.includes(product.id) &&
                          product.id !== item.productId;

                        return (
                          <option
                            key={product.id}
                            value={product.id}
                            disabled={alreadySelected}
                          >
                            {product.name}
                            {product.sku ? ` (${product.sku})` : ""}
                            {alreadySelected ? " - Already added" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Quantity */}
                  <div>
                    <label
                      htmlFor={`po-quantity-${item.rowId}`}
                      className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Ordered Quantity
                    </label>

                    <input
                      id={`po-quantity-${item.rowId}`}
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={item.orderedQuantity}
                      onChange={(event) =>
                        updateItem(
                          item.rowId,
                          "orderedQuantity",
                          event.target.value
                        )
                      }
                      disabled={loading}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  {/* Unit cost */}
                  <div>
                    <label
                      htmlFor={`po-cost-${item.rowId}`}
                      className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
                    >
                      Unit Cost
                    </label>

                    <input
                      id={`po-cost-${item.rowId}`}
                      type="number"
                      min="0"
                      max="1000000000"
                      step="0.01"
                      required
                      value={item.unitCost}
                      onChange={(event) =>
                        updateItem(
                          item.rowId,
                          "unitCost",
                          event.target.value
                        )
                      }
                      disabled={loading}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  {/* Line total */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Line Total
                    </label>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm font-semibold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                      {formatAmount(lineTotal)}
                    </div>
                  </div>
                </div>

                {selectedProduct && (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    SKU: {selectedProduct.sku || "—"}
                    {selectedProduct.unit
                      ? ` · Unit: ${selectedProduct.unit}`
                      : ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Notes */}
      <div className="border-t border-slate-200 pt-5 dark:border-slate-700">
        <label
          htmlFor="po-notes"
          className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          Notes (Optional)
        </label>

        <textarea
          id="po-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Add any additional information about this purchase order..."
          disabled={loading}
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
        />

        <p className="mt-1 text-right text-xs text-slate-400">
          {notes.length}/1000
        </p>
      </div>

      {/* Total */}
      <div className="flex flex-col gap-3 rounded-xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-900/60 dark:bg-cyan-950/30 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-white p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300">
            <ShoppingCart size={20} />
          </div>

          <div>
            <p className="text-sm font-medium text-cyan-900 dark:text-cyan-200">
              Estimated Purchase Order Total
            </p>

            <p className="text-xs text-cyan-700 dark:text-cyan-400">
              Based on the quantities and unit costs entered.
            </p>
          </div>
        </div>

        <p className="text-2xl font-bold tabular-nums text-cyan-900 dark:text-cyan-200">
          {formatAmount(totalAmount)}
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 dark:border-slate-700 sm:flex-row sm:justify-end">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X size={16} />
            Cancel
          </button>
        )}

        <button
          type="submit"
          disabled={
            loading ||
            activeSuppliers.length === 0 ||
            activeWarehouses.length === 0 ||
            activeProducts.length === 0
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Creating Purchase Order...
            </>
          ) : (
            <>
              <Plus size={17} />
              Create Purchase Order
            </>
          )}
        </button>
      </div>
    </form>
  );
}
