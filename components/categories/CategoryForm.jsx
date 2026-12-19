
"use client";

import { useEffect, useState } from "react";
import { FolderPlus, Save, X } from "lucide-react";

import FormField from "@/components/ui/FormField";

export default function CategoryForm({
  editingCategory,
  onSubmit,
  onCancel,
  saving,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name || "");
      setDescription(editingCategory.description || "");
    } else {
      setName("");
      setDescription("");
    }
  }, [editingCategory]);

  const handleSubmit = (e) => {
    e.preventDefault();

    onSubmit({ name, description });
  };

  const handleCancel = () => {
    setName("");
    setDescription("");
    onCancel();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-lg bg-cyan-100 p-2 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400">
          <FolderPlus size={20} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editingCategory ? "Edit Category" : "Add New Category"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create a category for organizing products.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Category Name" htmlFor="category-name">
          <input
            id="category-name"
            name="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Electronics"
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </FormField>

        <FormField label="Description" htmlFor="category-description">
          <input
            id="category-description"
            name="description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief category description"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </FormField>
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={16} />
          {saving
            ? "Saving..."
            : editingCategory
              ? "Update Category"
              : "Create Category"}
        </button>

        {editingCategory && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X size={16} />
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
