
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Package,
  PackageCheck,
  PackageX,
  Pencil,
  Power,
  RotateCcw,
  Loader2,
} from "lucide-react";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

import StatCard from "@/components/ui/StatCard";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import StatusBadge from "@/components/ui/StatusBadge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

import ProductForm from "@/components/products/ProductForm";

import {
  getProducts,
  createProduct,
  updateProduct,
  deactivateProduct,
  reactivateProduct,
} from "@/lib/product";

import { getCategories } from "@/lib/category";
import { getSuppliers } from "@/lib/supplier";

// Older product records without a status are treated as active.
const getProductStatus = (product) =>
  product.status === "inactive" ? "inactive" : "active";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [editingProduct, setEditingProduct] = useState(null);

  const [productToChange, setProductToChange] = useState(null);
  const [statusAction, setStatusAction] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load products, categories, and suppliers.
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [productData, categoryData, supplierData] =
        await Promise.all([
          getProducts(),
          getCategories(),
          getSuppliers(),
        ]);

      setProducts(productData);
      setCategories(categoryData);
      setSuppliers(supplierData);
    } catch (err) {
      console.error("Product loading error:", err);
      setError(err.message || "Failed to load product data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Search and filter products.
  const filteredProducts = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        product.name?.toLowerCase().includes(searchValue) ||
        product.sku?.toLowerCase().includes(searchValue) ||
        product.categoryName?.toLowerCase().includes(searchValue) ||
        product.supplierName?.toLowerCase().includes(searchValue);

      const status = getProductStatus(product);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [products, search, statusFilter]);

  // Statistics.
  const totalProducts = products.length;

  const activeProducts = products.filter(
    (product) => getProductStatus(product) === "active"
  ).length;

  const inactiveProducts = products.filter(
    (product) => getProductStatus(product) === "inactive"
  ).length;

  // Create or update product.
  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingProduct) {
        await updateProduct(editingProduct.id, data);
        setSuccess("Product updated successfully.");
        setEditingProduct(null);
      } else {
        await createProduct(data);
        setSuccess("Product created successfully.");
      }

      await loadData();
    } catch (err) {
      console.error("Product save error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  // Edit product.
  const handleEdit = (product) => {
    setEditingProduct(product);
    setSuccess("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel editing.
  const handleCancelEdit = () => {
    setEditingProduct(null);
  };

  // Open status confirmation.
  const openStatusDialog = (product, action) => {
    setError("");
    setSuccess("");

    setProductToChange(product);
    setStatusAction(action);
  };

  // Close status confirmation.
  const closeStatusDialog = () => {
    if (changingStatus) return;

    setProductToChange(null);
    setStatusAction("");
  };

  // Deactivate or reactivate product.
  const handleStatusChange = async () => {
    if (!productToChange || !statusAction) return;

    try {
      setChangingStatus(true);
      setError("");
      setSuccess("");

      if (statusAction === "deactivate") {
        await deactivateProduct(productToChange.id);
        setSuccess("Product deactivated successfully.");
      } else {
        await reactivateProduct(productToChange.id);
        setSuccess("Product reactivated successfully.");
      }

      setProductToChange(null);
      setStatusAction("");

      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update product status.");
    } finally {
      setChangingStatus(false);
    }
  };

  const dialogTitle =
    statusAction === "deactivate"
      ? "Deactivate Product"
      : "Reactivate Product";

  const dialogMessage =
    statusAction === "deactivate"
      ? `Are you sure you want to deactivate "${productToChange?.name}"? It will no longer be available for new inventory operations.`
      : `Are you sure you want to reactivate "${productToChange?.name}"? Its category must be active.`;

  const dialogConfirmText =
    statusAction === "deactivate" ? "Deactivate" : "Reactivate";

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <div className="space-y-6">
          <PageHeader
            title="Product Management"
            description="Create and manage your product catalogue."
          />

          {/* Alerts */}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-300">
              {success}
            </div>
          )}

          {/* Statistics */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Total Products"
              value={totalProducts}
              icon={Package}
            />

            <StatCard
              title="Active Products"
              value={activeProducts}
              icon={PackageCheck}
            />

            <StatCard
              title="Inactive Products"
              value={inactiveProducts}
              icon={PackageX}
            />
          </div>

          {/* Product Form */}
          <ProductForm
            categories={categories}
            suppliers={suppliers}
            initialData={editingProduct}
            onSubmit={handleSubmit}
            onCancel={handleCancelEdit}
            loading={saving}
          />

          {/* Product List */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Product List
                </h2>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Manage active and inactive products.
                </p>
              </div>

              {/* Search */}
              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search products, SKU, supplier..."
                />
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "all",
                    label: "All Products",
                    count: totalProducts,
                  },
                  {
                    value: "active",
                    label: "Active",
                    count: activeProducts,
                  },
                  {
                    value: "inactive",
                    label: "Inactive",
                    count: inactiveProducts,
                  },
                ].map((filter) => (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setStatusFilter(filter.value)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                      statusFilter === filter.value
                        ? "bg-cyan-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {filter.label}
                    <span className="ml-2 opacity-75">
                      {filter.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Product Table */}
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
                <Loader2 className="animate-spin" size={20} />
                Loading products...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-12 text-center">
                <Package
                  size={36}
                  className="mx-auto mb-3 text-slate-400"
                />

                <p className="font-medium text-slate-700 dark:text-slate-200">
                  No products found.
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Try another search term or status filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Product</th>
                      <th className="px-5 py-4">SKU</th>
                      <th className="px-5 py-4">Category</th>
                      <th className="px-5 py-4">Default Supplier</th>
                      <th className="px-5 py-4">Unit</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredProducts.map((product) => {
                      const status = getProductStatus(product);

                      return (
                        <tr
                          key={product.id}
                          className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="rounded-lg bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
                                <Package size={18} />
                              </div>

                              <div>
                                <p className="font-medium text-slate-900 dark:text-white">
                                  {product.name}
                                </p>

                                {product.description && (
                                  <p className="mt-1 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                                    {product.description}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 font-medium text-slate-600 dark:text-slate-300">
                            {product.sku}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {product.categoryName || "—"}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {product.supplierName || "—"}
                          </td>

                          <td className="px-5 py-4 capitalize text-slate-600 dark:text-slate-300">
                            {product.unit}
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={status} />
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(product)}
                                title="Edit product"
                                className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                              >
                                <Pencil size={17} />
                              </button>

                              {status === "active" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(product, "deactivate")
                                  }
                                  title="Deactivate product"
                                  className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                >
                                  <Power size={17} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(product, "reactivate")
                                  }
                                  title="Reactivate product"
                                  className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                                >
                                  <RotateCcw size={17} />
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
            )}
          </div>
        </div>

        {/* Status Confirmation */}
        <ConfirmDialog
          open={Boolean(productToChange)}
          title={dialogTitle}
          message={dialogMessage}
          confirmText={dialogConfirmText}
          onConfirm={handleStatusChange}
          onCancel={closeStatusDialog}
          loading={changingStatus}
        />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
