
"use client";

import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  Loader2,
} from "lucide-react";

import FormField from "@/components/ui/FormField";

const operationOptions = [
  {
    value: "receive",
    label: "Receive Stock",
    description: "Add incoming stock to a warehouse.",
    icon: ArrowDownToLine,
  },
  {
    value: "issue",
    label: "Issue Stock",
    description: "Remove stock from a warehouse.",
    icon: ArrowUpFromLine,
  },
  {
    value: "adjust",
    label: "Adjust Stock",
    description: "Set the exact corrected stock quantity.",
    icon: RefreshCw,
  },
];

export default function StockOperationForm({
  inventory = [],
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [type, setType] = useState("receive");
  const [inventoryId, setInventoryId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState({});

  const selectedInventory = inventory.find(
    (item) => item.id === inventoryId
  );

  const validate = () => {
    const nextErrors = {};
    const parsedQuantity = Number(quantity);

    if (!inventoryId) {
      nextErrors.inventoryId = "Please select an inventory record.";
    }

    if (
      quantity.trim() === "" ||
      !Number.isSafeInteger(parsedQuantity) ||
      parsedQuantity < 0
    ) {
      nextErrors.quantity = "Enter a valid non-negative whole number.";
    } else if (type !== "adjust" && parsedQuantity === 0) {
      nextErrors.quantity = "Quantity must be greater than zero.";
    }

    if (!reason.trim()) {
      nextErrors.reason = "Please provide a reason.";
    } else if (reason.trim().length > 500) {
      nextErrors.reason = "Reason cannot exceed 500 characters.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validate()) return;

    await onSubmit({
      inventoryId,
      type,
      quantity: Number(quantity),
      reason: reason.trim(),
    });
  };

  const handleTypeChange = (value) => {
    setType(value);
    setQuantity("");
    setErrors({});
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="mb-3 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Operation Type
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {operationOptions.map((option) => {
            const Icon = option.icon;
            const active = type === option.value;

            return (
              <button
                key={option.value}
                type="button"
                disabled={loading}
                onClick={() => handleTypeChange(option.value)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? "border-cyan-500 bg-cyan-50 dark:bg-cyan-950/30"
                    : "border-gray-200 hover:border-cyan-300 dark:border-gray-700"
                }`}
              >
                <Icon
                  size={20}
                  className={
                    active
                      ? "mb-2 text-cyan-600"
                      : "mb-2 text-gray-500"
                  }
                />

                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {option.label}
                </p>

                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <FormField
        label="Product / Warehouse"
        htmlFor="inventoryId"
        error={errors.inventoryId}
      >
        <select
          id="inventoryId"
          value={inventoryId}
          onChange={(event) => {
            setInventoryId(event.target.value);
            setErrors((prev) => ({
              ...prev,
              inventoryId: "",
            }));
          }}
          disabled={loading}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-cyan-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        >
          <option value="">Select product and warehouse</option>

          {inventory.map((item) => (
            <option key={item.id} value={item.id}>
              {item.productName} ({item.sku}) — {item.warehouseName}
              {" "} | Available: {item.quantity} {item.unit}
            </option>
          ))}
        </select>
      </FormField>

      {selectedInventory && (
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-900 dark:bg-cyan-950/30">
          <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
            Selected Inventory
          </p>

          <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-gray-500 dark:text-gray-400">Product</p>
              <p className="font-semibold text-gray-900 dark:text-white">
                {selectedInventory.productName}
              </p>
            </div>

            <div>
              <p className="text-gray-500 dark:text-gray-400">Warehouse</p>
              <p className="font-semibold text-gray-900 dark:text-white">
                {selectedInventory.warehouseName}
              </p>
            </div>

            <div>
              <p className="text-gray-500 dark:text-gray-400">Current Stock</p>
              <p className="font-semibold text-gray-900 dark:text-white">
                {selectedInventory.quantity} {selectedInventory.unit}
              </p>
            </div>

            <div>
              <p className="text-gray-500 dark:text-gray-400">
                Reorder Level
              </p>
              <p className="font-semibold text-gray-900 dark:text-white">
                {selectedInventory.reorderLevel} {selectedInventory.unit}
              </p>
            </div>
          </div>
        </div>
      )}

      <FormField
        label={
          type === "adjust"
            ? "New Target Quantity"
            : "Quantity"
        }
        htmlFor="quantity"
        error={errors.quantity}
      >
        <input
          id="quantity"
          type="number"
          min="0"
          step="1"
          value={quantity}
          onChange={(event) => {
            setQuantity(event.target.value);
            setErrors((prev) => ({
              ...prev,
              quantity: "",
            }));
          }}
          placeholder={
            type === "adjust"
              ? "Enter corrected stock quantity"
              : "Enter quantity"
          }
          disabled={loading}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-cyan-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        />
      </FormField>

      <FormField
        label="Reason"
        htmlFor="reason"
        error={errors.reason}
      >
        <textarea
          id="reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setErrors((prev) => ({
              ...prev,
              reason: "",
            }));
          }}
          placeholder="Explain why this stock operation is being performed..."
          disabled={loading}
          className="w-full resize-none rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-cyan-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        />
      </FormField>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={loading || inventory.length === 0}
          className="flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Processing...
            </>
          ) : (
            "Complete Operation"
          )}
        </button>
      </div>
    </form>
  );
}
