
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Truck,
  Building2,
  Building,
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

import SupplierForm from "@/components/suppliers/SupplierForm";

import {
  getSuppliers,
  createSupplier,
  updateSupplier,
  deactivateSupplier,
  reactivateSupplier,
} from "@/lib/supplier";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [editingSupplier, setEditingSupplier] = useState(null);

  const [supplierToChange, setSupplierToChange] = useState(null);
  const [statusAction, setStatusAction] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load suppliers
  const loadSuppliers = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getSuppliers();
      setSuppliers(data);
    } catch (err) {
      console.error("Supplier loading error:", err);
      setError(err.message || "Failed to load suppliers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  // Treat older records without status as active
  const getSupplierStatus = (supplier) =>
    supplier.status === "inactive" ? "inactive" : "active";

  // Search and filter
  const filteredSuppliers = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const matchesSearch = [
        supplier.companyName,
        supplier.contactPerson,
        supplier.email,
        supplier.phone,
      ].some((value) => value?.toLowerCase().includes(searchValue));

      const status = getSupplierStatus(supplier);

      const matchesStatus =
        statusFilter === "all" || status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, statusFilter]);

  // Statistics
  const totalSuppliers = suppliers.length;

  const activeSuppliers = suppliers.filter(
    (supplier) => getSupplierStatus(supplier) === "active"
  ).length;

  const inactiveSuppliers = suppliers.filter(
    (supplier) => getSupplierStatus(supplier) === "inactive"
  ).length;

  // Create or update
  const handleSubmit = async (data) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, data);
        setSuccess("Supplier updated successfully.");
        setEditingSupplier(null);
      } else {
        await createSupplier(data);
        setSuccess("Supplier created successfully.");
      }

      await loadSuppliers();
    } catch (err) {
      console.error("Supplier save error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  // Edit supplier
  const handleEdit = (supplier) => {
    setEditingSupplier(supplier);
    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingSupplier(null);
  };

  // Open status confirmation
  const openStatusDialog = (supplier, action) => {
    setError("");
    setSuccess("");
    setSupplierToChange(supplier);
    setStatusAction(action);
  };

  // Close status confirmation
  const closeStatusDialog = () => {
    if (changingStatus) return;

    setSupplierToChange(null);
    setStatusAction("");
  };

  // Deactivate or reactivate
  const handleStatusChange = async () => {
    if (!supplierToChange || !statusAction) return;

    try {
      setChangingStatus(true);
      setError("");
      setSuccess("");

      if (statusAction === "deactivate") {
        await deactivateSupplier(supplierToChange.id);
        setSuccess("Supplier deactivated successfully.");
      } else {
        await reactivateSupplier(supplierToChange.id);
        setSuccess("Supplier reactivated successfully.");
      }

      setSupplierToChange(null);
      setStatusAction("");

      await loadSuppliers();
    } catch (err) {
      console.error("Supplier status error:", err);
      setError(err.message || "Failed to update supplier status.");
    } finally {
      setChangingStatus(false);
    }
  };

  const dialogTitle =
    statusAction === "deactivate"
      ? "Deactivate Supplier"
      : "Reactivate Supplier";

  const dialogMessage =
    statusAction === "deactivate"
      ? `Are you sure you want to deactivate "${supplierToChange?.companyName}"? It will no longer be available for new product or purchase order assignments.`
      : `Are you sure you want to reactivate "${supplierToChange?.companyName}"? It will become available for new assignments again.`;

  const dialogConfirmText =
    statusAction === "deactivate" ? "Deactivate" : "Reactivate";

  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>
        <div className="space-y-6">
          <PageHeader
            title="Supplier Management"
            description="Manage supplier details and contact information."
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
              title="Total Suppliers"
              value={totalSuppliers}
              icon={Truck}
            />

            <StatCard
              title="Active Suppliers"
              value={activeSuppliers}
              icon={Building2}
            />

            <StatCard
              title="Inactive Suppliers"
              value={inactiveSuppliers}
              icon={Building}
            />
          </div>

          {/* Supplier Form */}
          <SupplierForm
            initialData={editingSupplier}
            onSubmit={handleSubmit}
            onCancel={handleCancelEdit}
            loading={saving}
          />

          {/* Supplier List */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 p-5 dark:border-slate-700">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Supplier Directory
                </h2>

                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Search and manage your active and inactive suppliers.
                </p>
              </div>

              {/* Search */}
              <div className="w-full sm:max-w-xs">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search suppliers..."
                />
              </div>

              {/* Status filters */}
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "all",
                    label: "All Suppliers",
                    count: totalSuppliers,
                  },
                  {
                    value: "active",
                    label: "Active",
                    count: activeSuppliers,
                  },
                  {
                    value: "inactive",
                    label: "Inactive",
                    count: inactiveSuppliers,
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
              <div className="flex items-center justify-center gap-2 p-12 text-slate-500">
                <Loader2 className="animate-spin" size={20} />
                Loading suppliers...
              </div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="p-12 text-center">
                <Building2
                  size={36}
                  className="mx-auto mb-3 text-slate-400"
                />

                <p className="font-medium text-slate-700 dark:text-slate-200">
                  No suppliers found.
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Add a supplier or try another search or status filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-4">Company</th>
                      <th className="px-5 py-4">Contact Person</th>
                      <th className="px-5 py-4">Email</th>
                      <th className="px-5 py-4">Phone</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredSuppliers.map((supplier) => {
                      const status = getSupplierStatus(supplier);

                      return (
                        <tr
                          key={supplier.id}
                          className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="rounded-lg bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
                                <Truck size={18} />
                              </div>

                              <div>
                                <p className="font-medium text-slate-900 dark:text-white">
                                  {supplier.companyName}
                                </p>

                                {supplier.address && (
                                  <p className="mt-1 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                                    {supplier.address}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {supplier.contactPerson || "—"}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {supplier.email || "—"}
                          </td>

                          <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                            {supplier.phone || "—"}
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={status} />
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(supplier)}
                                title="Edit supplier"
                                className="rounded-lg p-2 text-cyan-700 transition hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950"
                              >
                                <Pencil size={17} />
                              </button>

                              {status === "active" ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(supplier, "deactivate")
                                  }
                                  title="Deactivate supplier"
                                  className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                                >
                                  <Power size={17} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openStatusDialog(supplier, "reactivate")
                                  }
                                  title="Reactivate supplier"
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
          open={Boolean(supplierToChange)}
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
