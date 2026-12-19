
"use client";

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

const productsRef = collection(db, "products");

// Get all products.
export const getProducts = async () => {
  const snapshot = await getDocs(productsRef);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
};

// Check whether SKU already exists.
const isSKUtaken = async (sku, excludeId = null) => {
  const normalizedSKU = sku.trim().toUpperCase();

  const productQuery = query(
    productsRef,
    where("sku", "==", normalizedSKU)
  );

  const snapshot = await getDocs(productQuery);

  return snapshot.docs.some((item) => item.id !== excludeId);
};

// Validate category.
const getActiveCategory = async (categoryId) => {
  if (!categoryId) {
    throw new Error("Please select a category.");
  }

  const categorySnapshot = await getDoc(
    doc(db, "categories", categoryId)
  );

  if (!categorySnapshot.exists()) {
    throw new Error("Selected category does not exist.");
  }

  const category = categorySnapshot.data();

  if (category.status !== "active") {
    throw new Error("Please select an active category.");
  }

  return category;
};

// Validate supplier.
// An inactive supplier can remain assigned to an existing product,
// but cannot be newly assigned.
const getSupplierForProduct = async (
  supplierId,
  existingSupplierId = null
) => {
  if (!supplierId) {
    return {
      supplierId: "",
      supplierName: "",
    };
  }

  const supplierSnapshot = await getDoc(
    doc(db, "suppliers", supplierId)
  );

  if (!supplierSnapshot.exists()) {
    throw new Error("Selected supplier does not exist.");
  }

  const supplier = supplierSnapshot.data();

  const isKeepingExistingSupplier =
    existingSupplierId === supplierId;

  if (
    supplier.status !== "active" &&
    !isKeepingExistingSupplier
  ) {
    throw new Error(
      "This supplier is inactive. Please select an active supplier."
    );
  }

  return {
    supplierId,
    supplierName: supplier.companyName || "",
  };
};

// Create product.
export const createProduct = async (data) => {
  const name = (data.name || "").trim();
  const sku = (data.sku || "").trim().toUpperCase();
  const description = (data.description || "").trim();
  const unit = data.unit;

  if (!name || !sku || !unit) {
    throw new Error("Please complete all required fields.");
  }

  if (await isSKUtaken(sku)) {
    throw new Error("A product with this SKU already exists.");
  }

  const category = await getActiveCategory(data.categoryId);

  const supplier = await getSupplierForProduct(
    data.supplierId || ""
  );

  return addDoc(productsRef, {
    name,
    nameNormalized: name.toLowerCase(),
    sku,
    categoryId: data.categoryId,
    categoryName: category.name,
    supplierId: supplier.supplierId,
    supplierName: supplier.supplierName,
    description,
    unit,
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

// Update product.
export const updateProduct = async (id, data) => {
  const name = (data.name || "").trim();
  const sku = (data.sku || "").trim().toUpperCase();
  const description = (data.description || "").trim();
  const unit = data.unit;

  if (!id) {
    throw new Error("Product ID is required.");
  }

  if (!name || !sku || !unit) {
    throw new Error("Please complete all required fields.");
  }

  if (await isSKUtaken(sku, id)) {
    throw new Error("A product with this SKU already exists.");
  }

  const productSnapshot = await getDoc(doc(db, "products", id));

  if (!productSnapshot.exists()) {
    throw new Error("Product not found.");
  }

  const existingProduct = productSnapshot.data();

  const category = await getActiveCategory(data.categoryId);

  const supplier = await getSupplierForProduct(
    data.supplierId || "",
    existingProduct.supplierId || null
  );

  return updateDoc(doc(db, "products", id), {
    name,
    nameNormalized: name.toLowerCase(),
    sku,
    categoryId: data.categoryId,
    categoryName: category.name,
    supplierId: supplier.supplierId,
    supplierName: supplier.supplierName,
    description,
    unit,
    updatedAt: serverTimestamp(),
  });
};

// Deactivate product.
export const deactivateProduct = async (id) => {
  return updateDoc(doc(db, "products", id), {
    status: "inactive",
    updatedAt: serverTimestamp(),
  });
};

// Reactivate product.
export const reactivateProduct = async (id) => {
  const productSnapshot = await getDoc(doc(db, "products", id));

  if (!productSnapshot.exists()) {
    throw new Error("Product not found.");
  }

  const product = productSnapshot.data();

  await getActiveCategory(product.categoryId);

  return updateDoc(doc(db, "products", id), {
    status: "active",
    updatedAt: serverTimestamp(),
  });
};
