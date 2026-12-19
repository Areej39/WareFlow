
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  Package,
  Warehouse,
  AlertTriangle,
  CircleAlert,
  Loader2,
  Pencil,
  Archive,
  RotateCcw,
} from "lucide-react";

import { useAuth } from "@/components/providers/AuthProvider";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

import StatCard from "@/components/ui/StatCard";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import StatusBadge from "@/components/ui/StatusBadge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

import InventoryForm from "@/components/inventory/InventoryForm";

import {
  getInventory,
  createInventory,
  updateInventory,
  archiveInventory,
  reactivateInventory,
} from "@/lib/inventory";

import { getProducts } from "@/lib/product";
import { getWarehouses } from "@/lib/warehouse";

// Older inventory records without a status are treated as active.
const getInventoryStatus = (item) =>
  item.status === "inactive" ? "inactive" : "active";

export default function InventoryPage() {
  const [inventory, setInventory] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);

  const [editingInventory, setEditingInventory] = useState(null);
  const [inventoryToChange, setInventoryToChange] = useState(null);
  const [statusAction, setStatusAction] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [formKey, setFormKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  // Load inventory, products and warehouses
  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [inventoryData, productData, warehouseData] =
        await Promise.all([
          getInventory(),
          getProducts(),
          getWarehouses(),
        ]);

      setInventory(inventoryData);
      setProducts(productData);
      setWarehouses(warehouseData);
    } catch (err) {
      console.error("Inventory loading error:", err);
      setError(err.message || "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Inventory filters
  const filteredInventory = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return inventory.filter((item) => {
      const matchesSearch =
        item.productName?.toLowerCase().includes(searchValue) ||
        item.sku?.toLowerCase().includes(searchValue) ||
        item.warehouseName?.toLowerCase().includes(searchValue) ||
        item.categoryName?.toLowerCase().includes(searchValue);

      const status = getInventoryStatus(item);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [inventory, search, statusFilter]);

  // Statistics count active inventory only.
  const activeInventory = inventory.filter(
    (item) => getInventoryStatus(item) === "active"
  );

  const activeRecords = activeInventory.length;

  const archivedRecords = inventory.length - activeRecords;

  const totalStock = activeInventory.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0
  );

  const lowStock = activeInventory.filter(
    (item) =>
      Number(item.quantity) > 0 &&
      Number(item.quantity) <= Number(item.reorderLevel)
  ).length;

  const outOfStock = activeInventory.filter(
    (item) => Number(item.quantity) === 0
  ).length;

  // Create inventory or update reorder level
  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingInventory) {
        await updateInventory(editingInventory.id, data);
        setSuccess("Inventory reorder level updated successfully.");
        setEditingInventory(null);
      } else {
        await createInventory(data);
        setSuccess("Inventory record created successfully.");
        setFormKey((prev) => prev + 1);
      }

      await loadData();
    } catch (err) {
      setError(err.message || "Failed to save inventory.");
    } finally {
      setSaving(false);
    }
  };

  // Start editing
  const handleEdit = (item) => {
    setEditingInventory(item);
    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Cancel form editing
  const handleCancelForm = () => {
    setEditingInventory(null);
    setError("");
    setSuccess("");
  };

  // Open archive/reactivate confirmation
  const openStatusDialog = (item, action) => {
    setError("");
    setSuccess("");

    setInventoryToChange(item);
    setStatusAction(action);
  };

  // Close confirmation
  const closeStatusDialog = () => {
    if (changingStatus) return;

    setInventoryToChange(null);
    setStatusAction("");
  };

  // Archive or reactivate inventory
  const handleStatusChange = async () => {
    if (!inventoryToChange || !statusAction) return;

    try {
      setChangingStatus(true);
      setError("");
      setSuccess("");

      if (statusAction === "archive") {
        await archiveInventory(inventoryToChange.id);
        setSuccess("Inventory record archived successfully.");

        if (editingInventory?.id === inventoryToChange.id) {
          setEditingInventory(null);
        }
      } else {
        await reactivateInventory(inventoryToChange.id);
        setSuccess("Inventory record reactivated successfully.");
      }

      setInventoryToChange(null);
      setStatusAction("");

      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update inventory status.");
    } finally {
      setChangingStatus(false);
    }
  };

  // Stock status
  const getStockStatus = (item) => {
    const quantity = Number(item.quantity) || 0;
    const reorderLevel = Number(item.reorderLevel) || 0;

    if (quantity === 0) {
      return {
        label: "Out of Stock",
        className:
          "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
      };
    }

    if (quantity <= reorderLevel) {
      return {
        label: "Low Stock",
        className:
          "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
      };
    }

    return {
      label: "In Stock",
      className:
        "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400",
    };
  };

  const dialogTitle =
    statusAction === "archive"
      ? "Archive Inventory Record"
      : "Reactivate Inventory Record";

  const dialogMessage =
    statusAction === "archive"
      ? `Are you sure you want to archive "${inventoryToChange?.productName}" at "${inventoryToChange?.warehouseName}"? Only records with zero stock can be archived.`
      : `Are you sure you want to reactivate "${inventoryToChange?.productName}" at "${inventoryToChange?.warehouseName}"? Its product and warehouse must both be active.`;

  const dialogConfirmText =
    statusAction === "archive" ? "Archive" : "Reactivate";

  return (
    <ProtectedRoute allowedRoles={["admin", "staff"]}>
      <DashboardLayout>
        <div className="space-y-6">
          <PageHeader
            title="Inventory Management"
            description="Monitor stock levels across your warehouses."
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Active Inventory Records"
              value={activeRecords}
              icon={Boxes}
            />

            <StatCard
              title="Total Stock Units"
              value={totalStock}
              icon={Package}
            />

            <StatCard
              title="Low Stock"
              value={lowStock}
              icon={AlertTriangle}
            />

            <StatCard
              title="Out of Stock"
              value={outOfStock}
              icon={CircleAlert}
            />
          </div>

          {/* Inventory Form - Admin Only */}
          {isAdmin && (
            <InventoryForm
              key={formKey}
              products={products}
              warehouses={warehouses}
              initialData={editingInventory}
              onSubmit={handleSubmit}
              onCancel={handleCancelForm}
              loading={saving}
            />
          )}

          {/* Inventory List */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Inventory Records
                </h2>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Manage stock records by product and warehouse.
                </p>
              </div>

              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search inventory..."
                />
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "all",
                    label: "All",
                    count: inventory.length,
                  },
                  {
                    value: "active",
                    label: "Active",
                    count: activeRecords,
                  },
                  {
                    value: "inactive",
                    label: "Archived",
                    count: archivedRecords,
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

            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
                <Loader2 className="animate-spin" size={20} />
                Loading inventory...
              </div>
            ) : filteredInventory.length === 0 ? (
              <div className="p-12 text-center">
                <Warehouse
                  size={36}
                  className="mx-auto mb-3 text-slate-400"
                />

                <p className="font-medium text-slate-700 dark:text-slate-200">
                  No inventory records found.
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Try another search term or status filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Product</th>
                      <th className="px-5 py-4">SKU</th>
                      <th className="px-5 py-4">Warehouse</th>
                      <th className="px-5 py-4">Quantity</th>
                      <th className="px-5 py-4">Reorder Level</th>
                      <th className="px-5 py-4">Stock Status</th>
                      <th className="px-5 py-4">Record Status</th>
                      {isAdmin && (
                        <th className="px-5 py-4 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredInventory.map((item) => {
                      const stockStatus = getStockStatus(item);
                      const status = getInventoryStatus(item);

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-4">
                            <p className="font-medium text-slate-900 dark:text-white">
                              {item.productName}
                            </p>

                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {item.categoryName || "Uncategorized"}
                            </p>
                          </td>

                          <td className="px-5 py-4 font-medium text-slate-600 dark:text-slate-300">
                            {item.sku}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {item.warehouseName}
                          </td>

                          <td className="px-5 py-4 font-semibold text-slate-900 dark:text-white">
                            {item.quantity} {item.unit}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {item.reorderLevel} {item.unit}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${stockStatus.className}`}
                            >
                              {stockStatus.label}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={status} />
                          </td>

                          {isAdmin && (
                            <td className="px-5 py-4">
                              <div className="flex justify-end gap-2">
                                {status === "active" ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleEdit(item)}
                                      title="Edit reorder level"
                                      className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                                    >
                                      <Pencil size={17} />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStatusDialog(item, "archive")
                                      }
                                      title="Archive inventory record"
                                      className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                    >
                                      <Archive size={17} />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openStatusDialog(item, "reactivate")
                                    }
                                    title="Reactivate inventory record"
                                    className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                                  >
                                    <RotateCcw size={17} />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Archive / Reactivate Confirmation */}
          <ConfirmDialog
            open={Boolean(inventoryToChange)}
            title={dialogTitle}
            message={dialogMessage}
            confirmText={dialogConfirmText}
            onConfirm={handleStatusChange}
            onCancel={closeStatusDialog}
            loading={changingStatus}
          />
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
