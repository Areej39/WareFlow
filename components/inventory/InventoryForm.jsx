
"use client";

import { useEffect, useState } from "react";
import { Package, Warehouse } from "lucide-react";

export default function InventoryForm({
  products = [],
  warehouses = [],
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const isEditing = Boolean(initialData);

  const [productId, setProductId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialData) {
      setProductId(initialData.productId || "");
      setWarehouseId(initialData.warehouseId || "");
      setReorderLevel(String(initialData.reorderLevel ?? 0));
    } else {
      setProductId("");
      setWarehouseId("");
      setReorderLevel("0");
    }

    setError("");
  }, [initialData]);

  const activeProducts = products.filter(
    (product) => (product.status ?? "active") === "active"
  );

  const activeWarehouses = warehouses.filter(
    (warehouse) => (warehouse.status ?? "active") === "active"
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const parsedReorderLevel = Number(reorderLevel);

    if (
      reorderLevel.trim() === "" ||
      !Number.isInteger(parsedReorderLevel) ||
      parsedReorderLevel < 0
    ) {
      setError("Reorder level must be a non-negative whole number.");
      return;
    }

    if (!isEditing && !productId) {
      setError("Please select a product.");
      return;
    }

    if (!isEditing && !warehouseId) {
      setError("Please select a warehouse.");
      return;
    }

    const formData = isEditing
      ? {
          reorderLevel: parsedReorderLevel,
        }
      : {
          productId,
          warehouseId,
          reorderLevel: parsedReorderLevel,
        };

    try {
      await onSubmit(formData);
    } catch (err) {
      setError(err.message || "Unable to save inventory.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Product */}
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Product
        </label>

        {isEditing ? (
          <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900">
            <Package size={18} className="text-cyan-600" />
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                {initialData.productName || "Unnamed Product"}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {initialData.sku || "No SKU"}
              </p>
            </div>
          </div>
        ) : (
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            required
            className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:ring-cyan-900"
          >
            <option value="">Select product</option>

            {activeProducts.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} {product.sku ? `(${product.sku})` : ""}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Warehouse */}
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Warehouse
        </label>

        {isEditing ? (
          <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-gray-900">
            <Warehouse size={18} className="text-cyan-600" />
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              {initialData.warehouseName || "Unnamed Warehouse"}
            </p>
          </div>
        ) : (
          <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            required
            className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:ring-cyan-900"
          >
            <option value="">Select warehouse</option>

            {activeWarehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Reorder Level */}
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Reorder Level
        </label>

        <input
          type="number"
          min="0"
          step="1"
          required
          value={reorderLevel}
          onChange={(e) => setReorderLevel(e.target.value)}
          placeholder="Enter reorder level"
          className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:focus:ring-cyan-900"
        />

        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
          Alert when available stock reaches this quantity or below.
        </p>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end dark:border-gray-700">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? "Saving..."
            : isEditing
              ? "Update Reorder Level"
              : "Create Inventory"}
        </button>
      </div>
    </form>
  );
}
