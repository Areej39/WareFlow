
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Warehouse,
  Package,
  Power,
  Pencil,
  MapPin,
  Loader2,
  RotateCcw,
} from "lucide-react";

import ProtectedRoute from "@/components/auth/ProtectedRoute";
import DashboardLayout from "@/components/layout/DashboardLayout";

import StatCard from "@/components/ui/StatCard";
import PageHeader from "@/components/ui/PageHeader";
import SearchInput from "@/components/ui/SearchInput";
import StatusBadge from "@/components/ui/StatusBadge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

import WarehouseForm from "@/components/warehouses/WarehouseForm";

import {
  getWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  reactivateWarehouse,
} from "@/lib/warehouse";

// Older records without a status are treated as active.
const getWarehouseStatus = (warehouse) =>
  warehouse.status === "inactive" ? "inactive" : "active";

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState([]);
  const [editingWarehouse, setEditingWarehouse] = useState(null);

  const [warehouseToChange, setWarehouseToChange] = useState(null);
  const [statusAction, setStatusAction] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch warehouses
  const loadWarehouses = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getWarehouses();
      setWarehouses(data);
    } catch (err) {
      console.error("Warehouse loading error:", err);
      setError(err.message || "Unable to load warehouses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWarehouses();
  }, []);

  // Search and filter
  const filteredWarehouses = useMemo(() => {
    const term = search.trim().toLowerCase();

    return warehouses.filter((warehouse) => {
      const matchesSearch = [
        warehouse.name,
        warehouse.code,
        warehouse.location,
      ].some((value) => value?.toLowerCase().includes(term));

      const status = getWarehouseStatus(warehouse);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [warehouses, search, statusFilter]);

  // Statistics
  const totalWarehouses = warehouses.length;

  const activeWarehouses = warehouses.filter(
    (item) => getWarehouseStatus(item) === "active"
  ).length;

  const inactiveWarehouses = warehouses.filter(
    (item) => getWarehouseStatus(item) === "inactive"
  ).length;

  // Create or update warehouse
  const handleSubmit = async (formData) => {
    setError("");
    setSuccess("");

    try {
      setSaving(true);

      if (editingWarehouse) {
        await updateWarehouse(editingWarehouse.id, formData);
        setSuccess("Warehouse updated successfully.");
      } else {
        await createWarehouse(formData);
        setSuccess("Warehouse created successfully.");
      }

      setEditingWarehouse(null);
      await loadWarehouses();
    } catch (err) {
      setError(err.message || "Unable to save warehouse.");
    } finally {
      setSaving(false);
    }
  };

  // Start editing
  const handleEdit = (warehouse) => {
    setEditingWarehouse(warehouse);
    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Open status confirmation
  const openStatusDialog = (warehouse, action) => {
    setError("");
    setSuccess("");

    setWarehouseToChange(warehouse);
    setStatusAction(action);
  };

  // Close status confirmation
  const closeStatusDialog = () => {
    if (changingStatus) return;

    setWarehouseToChange(null);
    setStatusAction("");
  };

  // Deactivate or reactivate warehouse
  const handleStatusChange = async () => {
    if (!warehouseToChange || !statusAction) return;

    setError("");
    setSuccess("");

    try {
      setChangingStatus(true);

      if (statusAction === "deactivate") {
        await deleteWarehouse(warehouseToChange.id);
        setSuccess("Warehouse deactivated successfully.");

        if (editingWarehouse?.id === warehouseToChange.id) {
          setEditingWarehouse(null);
        }
      } else {
        await reactivateWarehouse(warehouseToChange.id);
        setSuccess("Warehouse reactivated successfully.");
      }

      setWarehouseToChange(null);
      setStatusAction("");

      await loadWarehouses();
    } catch (err) {
      setError(err.message || "Unable to update warehouse status.");
    } finally {
      setChangingStatus(false);
    }
  };

  const dialogTitle =
    statusAction === "deactivate"
      ? "Deactivate Warehouse"
      : "Reactivate Warehouse";

  const dialogMessage =
    statusAction === "deactivate"
      ? `Are you sure you want to deactivate "${warehouseToChange?.name}"? It will no longer be available for new inventory records.`
      : `Are you sure you want to reactivate "${warehouseToChange?.name}"?`;

  const dialogConfirmText =
    statusAction === "deactivate" ? "Deactivate" : "Reactivate";

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <div className="space-y-8">
          <PageHeader
            eyebrow="Inventory Management"
            title="Warehouses"
            description="Manage your warehouse locations and details."
          />

          {/* Alerts */}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-700 dark:border-cyan-900 dark:bg-cyan-950/40 dark:text-cyan-300">
              {success}
            </div>
          )}

          {/* Statistics */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Total Warehouses"
              value={totalWarehouses}
              icon={Warehouse}
            />

            <StatCard
              title="Active Warehouses"
              value={activeWarehouses}
              icon={Package}
            />

            <StatCard
              title="Inactive Warehouses"
              value={inactiveWarehouses}
              icon={Power}
            />
          </div>

          {/* Add / Edit Form */}
          <WarehouseForm
            editingWarehouse={editingWarehouse}
            onSubmit={handleSubmit}
            onCancel={() => setEditingWarehouse(null)}
            saving={saving}
          />

          {/* Warehouse List */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Warehouse List
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  View and manage active and inactive warehouses.
                </p>
              </div>

              {/* Search */}
              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search warehouses..."
                />
              </div>

              {/* Status Filters */}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "all",
                    label: "All Warehouses",
                    count: totalWarehouses,
                  },
                  {
                    value: "active",
                    label: "Active",
                    count: activeWarehouses,
                  },
                  {
                    value: "inactive",
                    label: "Inactive",
                    count: inactiveWarehouses,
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

            {/* Table */}
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                <Loader2 size={18} className="animate-spin" />
                Loading warehouses...
              </div>
            ) : filteredWarehouses.length === 0 ? (
              <div className="py-16 text-center">
                <Warehouse
                  size={35}
                  className="mx-auto text-slate-300 dark:text-slate-600"
                />

                <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">
                  No warehouses found.
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Try another search term or status filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-4">Warehouse</th>
                      <th className="px-6 py-4">Code</th>
                      <th className="px-6 py-4">Location</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredWarehouses.map((warehouse) => {
                      const status = getWarehouseStatus(warehouse);

                      return (
                        <tr
                          key={warehouse.id}
                          className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                            {warehouse.name}
                          </td>

                          <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                            {warehouse.code}
                          </td>

                          <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                            <span className="flex items-center gap-2">
                              <MapPin
                                size={15}
                                className="text-slate-400"
                              />
                              {warehouse.location}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <StatusBadge status={status} />
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(warehouse)}
                                className="rounded-lg p-2 text-cyan-600 hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                                title="Edit warehouse"
                              >
                                <Pencil size={17} />
                              </button>

                              {status === "active" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(warehouse, "deactivate")
                                  }
                                  className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                  title="Deactivate warehouse"
                                >
                                  <Power size={17} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(warehouse, "reactivate")
                                  }
                                  className="rounded-lg p-2 text-cyan-600 hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                                  title="Reactivate warehouse"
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
          </section>

          {/* Status Confirmation */}
          <ConfirmDialog
            open={Boolean(warehouseToChange)}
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
