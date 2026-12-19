
"use client";

import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import FormField from "@/components/ui/FormField";

const initialForm = {
  companyName: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white";

export default function SupplierForm({
  initialData = null,
  onSubmit,
  onCancel,
  loading = false,
}) {
  const [formData, setFormData] = useState(initialForm);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setFormData(
      initialData
        ? {
            companyName: initialData.companyName || "",
            contactPerson: initialData.contactPerson || "",
            email: initialData.email || "",
            phone: initialData.phone || "",
            address: initialData.address || "",
            notes: initialData.notes || "",
          }
        : initialForm
    );

    setErrors({});
  }, [initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: "",
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = {};

    if (!formData.companyName.trim()) {
      newErrors.companyName = "Company name is required.";
    }

    if (
      formData.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
    ) {
      newErrors.email = "Enter a valid email address.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) return;

    await onSubmit({
      ...formData,
      companyName: formData.companyName.trim(),
      contactPerson: formData.contactPerson.trim(),
      email: formData.email.trim().toLowerCase(),
      phone: formData.phone.trim(),
      address: formData.address.trim(),
      notes: formData.notes.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-cyan-50 p-3 text-cyan-600 dark:bg-cyan-950 dark:text-cyan-400">
          <Building2 size={22} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {initialData ? "Update Supplier" : "Add New Supplier"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enter the supplier's business and contact details.
          </p>
        </div>
      </div>

      <FormField label="Company Name" htmlFor="companyName" error={errors.companyName}>
        <input
          id="companyName"
          name="companyName"
          value={formData.companyName}
          onChange={handleChange}
          maxLength={120}
          required
          placeholder="e.g. ABC Supplies"
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <FormField label="Contact Person" htmlFor="contactPerson">
        <input
          id="contactPerson"
          name="contactPerson"
          value={formData.contactPerson}
          onChange={handleChange}
          maxLength={80}
          placeholder="Enter contact person's name"
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField label="Email Address" htmlFor="email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="supplier@example.com"
            className={inputClass}
            disabled={loading}
          />
        </FormField>

        <FormField label="Phone Number" htmlFor="phone">
          <input
            id="phone"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            maxLength={30}
            placeholder="Enter phone number"
            className={inputClass}
            disabled={loading}
          />
        </FormField>
      </div>

      <FormField label="Business Address" htmlFor="address">
        <textarea
          id="address"
          name="address"
          value={formData.address}
          onChange={handleChange}
          maxLength={300}
          rows={2}
          placeholder="Enter supplier address"
          className={inputClass}
          disabled={loading}
        />
      </FormField>

      <FormField label="Notes" htmlFor="notes">
        <textarea
          id="notes"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          maxLength={1000}
          rows={3}
          placeholder="Additional information (optional)"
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
          {loading ? "Saving..." : initialData ? "Update Supplier" : "Create Supplier"}
        </button>
      </div>
    </form>
  );
}
