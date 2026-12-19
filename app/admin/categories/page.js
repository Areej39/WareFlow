
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Folder,
  FolderCheck,
  FolderX,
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

import CategoryForm from "@/components/categories/CategoryForm";

import {
  getCategories,
  createCategory,
  updateCategory,
  deactivateCategory,
  reactivateCategory,
} from "@/lib/category";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [editingCategory, setEditingCategory] = useState(null);

  const [categoryToChange, setCategoryToChange] = useState(null);
  const [statusAction, setStatusAction] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load categories
  const loadCategories = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getCategories();
      setCategories(data);
    } catch (err) {
      console.error("Category loading error:", err);
      setError(err.message || "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  // Treat older records without a status as active
  const getCategoryStatus = (category) =>
    category.status === "inactive" ? "inactive" : "active";

  // Search and filter categories
  const filteredCategories = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return categories.filter((category) => {
      const matchesSearch =
        category.name?.toLowerCase().includes(searchValue) ||
        category.description?.toLowerCase().includes(searchValue);

      const status = getCategoryStatus(category);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  // Statistics
  const totalCategories = categories.length;

  const activeCategories = categories.filter(
    (category) => getCategoryStatus(category) === "active"
  ).length;

  const inactiveCategories = categories.filter(
    (category) => getCategoryStatus(category) === "inactive"
  ).length;

  // Create or update category
  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingCategory) {
        await updateCategory(editingCategory.id, data);
        setSuccess("Category updated successfully.");
        setEditingCategory(null);
      } else {
        await createCategory(data);
        setSuccess("Category created successfully.");
      }

      await loadCategories();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  // Edit category
  const handleEdit = (category) => {
    setEditingCategory(category);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingCategory(null);
  };

  // Open status confirmation
  const openStatusDialog = (category, action) => {
    setError("");
    setSuccess("");
    setCategoryToChange(category);
    setStatusAction(action);
  };

  // Close status confirmation
  const closeStatusDialog = () => {
    if (changingStatus) return;

    setCategoryToChange(null);
    setStatusAction("");
  };

  // Deactivate or reactivate category
  const handleStatusChange = async () => {
    if (!categoryToChange || !statusAction) return;

    try {
      setChangingStatus(true);
      setError("");
      setSuccess("");

      if (statusAction === "deactivate") {
        await deactivateCategory(categoryToChange.id);
        setSuccess("Category deactivated successfully.");
      } else {
        await reactivateCategory(categoryToChange.id);
        setSuccess("Category reactivated successfully.");
      }

      setCategoryToChange(null);
      setStatusAction("");

      await loadCategories();
    } catch (err) {
      setError(
        err.message || "Failed to update category status."
      );
    } finally {
      setChangingStatus(false);
    }
  };

  const dialogTitle =
    statusAction === "deactivate"
      ? "Deactivate Category"
      : "Reactivate Category";

  const dialogMessage =
    statusAction === "deactivate"
      ? `Are you sure you want to deactivate "${categoryToChange?.name}"? It will no longer be available for new product assignments.`
      : `Are you sure you want to reactivate "${categoryToChange?.name}"? It will become available for new product assignments again.`;

  const dialogConfirmText =
    statusAction === "deactivate" ? "Deactivate" : "Reactivate";

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <div className="space-y-6">
          <PageHeader
            title="Category Management"
            description="Create and manage product categories."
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
              title="Total Categories"
              value={totalCategories}
              icon={Folder}
            />

            <StatCard
              title="Active Categories"
              value={activeCategories}
              icon={FolderCheck}
            />

            <StatCard
              title="Inactive Categories"
              value={inactiveCategories}
              icon={FolderX}
            />
          </div>

          {/* Category Form */}
          <CategoryForm
            editingCategory={editingCategory}
            onSubmit={handleSubmit}
            onCancel={handleCancelEdit}
            saving={saving}
          />

          {/* Category List */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Category List
                </h2>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Manage active and inactive categories.
                </p>
              </div>

              {/* Search */}
              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search categories..."
                />
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "all", label: "All Categories", count: totalCategories },
                  { value: "active", label: "Active", count: activeCategories },
                  { value: "inactive", label: "Inactive", count: inactiveCategories },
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

            {/* Table */}
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
                <Loader2 className="animate-spin" size={20} />
                Loading categories...
              </div>
            ) : filteredCategories.length === 0 ? (
              <div className="p-12 text-center">
                <Folder
                  size={36}
                  className="mx-auto mb-3 text-slate-400"
                />

                <p className="font-medium text-slate-700 dark:text-slate-200">
                  No categories found.
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Try another search or status filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Category</th>
                      <th className="px-5 py-4">Description</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCategories.map((category) => {
                      const status = getCategoryStatus(category);

                      return (
                        <tr
                          key={category.id}
                          className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="rounded-lg bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
                                <Folder size={18} />
                              </div>

                              <span className="font-medium text-slate-900 dark:text-white">
                                {category.name}
                              </span>
                            </div>
                          </td>

                          <td className="max-w-xs px-5 py-4 text-slate-500 dark:text-slate-400">
                            {category.description || "—"}
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={status} />
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(category)}
                                title="Edit category"
                                className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                              >
                                <Pencil size={17} />
                              </button>

                              {status === "active" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(category, "deactivate")
                                  }
                                  title="Deactivate category"
                                  className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                >
                                  <Power size={17} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(category, "reactivate")
                                  }
                                  title="Reactivate category"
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
          open={Boolean(categoryToChange)}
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
