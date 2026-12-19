
"use client";

import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "@/lib/firebase";

const suppliersCollection = collection(db, "suppliers");

// Normalize company names so "ABC Traders" and "abc traders"
// are treated as duplicates.
function normalizeCompanyName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

// Check whether another supplier already uses this company name.
async function checkDuplicateCompanyName(companyName, excludeId = null) {
  const normalizedName = normalizeCompanyName(companyName);

  const q = query(
    suppliersCollection,
    where("companyNameNormalized", "==", normalizedName)
  );

  const snapshot = await getDocs(q);

  const duplicate = snapshot.docs.find(
    (supplierDoc) => supplierDoc.id !== excludeId
  );

  if (duplicate) {
    throw new Error("A supplier with this company name already exists.");
  }
}

// Get all suppliers.
export async function getSuppliers() {
  const snapshot = await getDocs(suppliersCollection);

  return snapshot.docs
    .map((supplierDoc) => ({
      id: supplierDoc.id,
      ...supplierDoc.data(),
    }))
    .sort((a, b) =>
      (a.companyName || "").localeCompare(b.companyName || "")
    );
}

// Create a supplier.
export async function createSupplier(data) {
  if (!data?.companyName?.trim()) {
    throw new Error("Company name is required.");
  }

  const companyName = data.companyName.trim();

  await checkDuplicateCompanyName(companyName);

  const supplierData = {
    companyName,
    companyNameNormalized: normalizeCompanyName(companyName),
    contactPerson: data.contactPerson?.trim() || "",
    email: data.email?.trim().toLowerCase() || "",
    phone: data.phone?.trim() || "",
    address: data.address?.trim() || "",
    notes: data.notes?.trim() || "",
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(suppliersCollection, supplierData);

  return {
    id: docRef.id,
    ...supplierData,
  };
}

// Update an existing supplier.
export async function updateSupplier(id, data) {
  if (!id) {
    throw new Error("Supplier ID is required.");
  }

  if (!data?.companyName?.trim()) {
    throw new Error("Company name is required.");
  }

  const companyName = data.companyName.trim();

  await checkDuplicateCompanyName(companyName, id);

  const supplierData = {
    companyName,
    companyNameNormalized: normalizeCompanyName(companyName),
    contactPerson: data.contactPerson?.trim() || "",
    email: data.email?.trim().toLowerCase() || "",
    phone: data.phone?.trim() || "",
    address: data.address?.trim() || "",
    notes: data.notes?.trim() || "",
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, "suppliers", id), supplierData);

  return {
    id,
    ...supplierData,
  };
}

// Deactivate a supplier without permanently deleting its record.
export async function deactivateSupplier(id) {
  if (!id) {
    throw new Error("Supplier ID is required.");
  }

  await updateDoc(doc(db, "suppliers", id), {
    status: "inactive",
    updatedAt: serverTimestamp(),
  });
}

// Reactivate an inactive supplier.
export async function reactivateSupplier(id) {
  if (!id) {
    throw new Error("Supplier ID is required.");
  }

  await updateDoc(doc(db, "suppliers", id), {
    status: "active",
    updatedAt: serverTimestamp(),
  });
}
