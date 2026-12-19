
"use client";

import { useEffect, useState } from "react";
import { Package } from "lucide-react";

import FormField from "@/components/ui/FormField";

const initialForm = {
  name: "",
  sku: "",
  categoryId: "",
  supplierId: "",
  unit: "piece",
  description: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

export default function ProductForm({
  categories = [],
  suppliers = [],
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        sku: initialData.sku || "",
        categoryId: initialData.categoryId || "",
        supplierId: initialData.supplierId || "",
        unit: initialData.unit || "piece",
        description: initialData.description || "",
      });
    } else {
      setFormData(initialForm);
    }

    setErrors({});
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setErrors((prev) => ({
      ...prev,
      [name]: "",
    }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Product name is required.";
    }

    if (!formData.sku.trim()) {
      newErrors.sku = "SKU is required.";
    }

    if (!formData.categoryId) {
      newErrors.categoryId = "Please select a category.";
    }

    if (!formData.unit) {
      newErrors.unit = "Please select a unit.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    await onSubmit({
      ...formData,
      name: formData.name.trim(),
      sku: formData.sku.trim().toUpperCase(),
      supplierId: formData.supplierId || "",
      description: formData.description.trim(),
    });
  };

  const selectedSupplierIsInactive =
    initialData?.supplierId &&
    initialData.supplierId === formData.supplierId &&
    !suppliers.some(
      (supplier) =>
        supplier.id === initialData.supplierId &&
        supplier.status === "active"
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-cyan-50 p-3 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400">
          <Package size={22} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialData ? "Update Product" : "Add New Product"}
          </h2>

          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enter the product information below.
          </p>
        </div>
      </div>

      <FormField label="Product Name" htmlFor="name" error={errors.name}>
        <input
          id="name"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="e.g. Wireless Keyboard"
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <FormField label="SKU" htmlFor="sku" error={errors.sku}>
        <input
          id="sku"
          name="sku"
          value={formData.sku}
          onChange={handleChange}
          placeholder="e.g. KEY-001"
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <FormField
        label="Category"
        htmlFor="categoryId"
        error={errors.categoryId}
      >
        <select
          id="categoryId"
          name="categoryId"
          value={formData.categoryId}
          onChange={handleChange}
          className={inputClass}
          disabled={loading}
        >
          <option value="">Select a category</option>

          {categories
            .filter((category) => category.status === "active")
            .map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
        </select>
      </FormField>

      <FormField
        label="Default Supplier (Optional)"
        htmlFor="supplierId"
      >
        <select
          id="supplierId"
          name="supplierId"
          value={formData.supplierId}
          onChange={handleChange}
          className={inputClass}
          disabled={loading}
        >
          <option value="">No supplier assigned</option>

          {suppliers
            .filter((supplier) => supplier.status === "active")
            .map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.companyName}
              </option>
            ))}

          {selectedSupplierIsInactive && (
            <option value={initialData.supplierId}>
              {initialData.supplierName || "Previously assigned supplier"} (Inactive)
            </option>
          )}
        </select>

        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          You can assign a supplier now or leave this field empty.
        </p>
      </FormField>

      <FormField
        label="Unit of Measurement"
        htmlFor="unit"
        error={errors.unit}
      >
        <select
          id="unit"
          name="unit"
          value={formData.unit}
          onChange={handleChange}
          className={inputClass}
          disabled={loading}
        >
          <option value="piece">Piece</option>
          <option value="box">Box</option>
          <option value="kg">Kilogram (kg)</option>
          <option value="gram">Gram (g)</option>
          <option value="litre">Litre (L)</option>
          <option value="metre">Metre (m)</option>
          <option value="pack">Pack</option>
        </select>
      </FormField>

      <FormField label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Optional product description"
          rows={3}
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-50"
        >
          {loading
            ? "Saving..."
            : initialData
              ? "Update Product"
              : "Create Product"}
        </button>
      </div>
    </form>
  );
}
