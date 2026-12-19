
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

const categoriesRef = collection(db, "categories");

// Get all categories
export const getCategories = async () => {
  const snapshot = await getDocs(categoriesRef);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
};

// Check whether a category name is already in use
const isCategoryNameTaken = async (name, excludeId = null) => {
  const normalizedName = name.trim().toLowerCase();

  const categoryQuery = query(
    categoriesRef,
    where("nameNormalized", "==", normalizedName)
  );

  const snapshot = await getDocs(categoryQuery);

  return snapshot.docs.some((item) => item.id !== excludeId);
};

// Create category
export const createCategory = async (data) => {
  const name = data.name.trim();
  const description = (data.description || "").trim();

  if (!name) {
    throw new Error("Category name is required.");
  }

  if (await isCategoryNameTaken(name)) {
    throw new Error("A category with this name already exists.");
  }

  return addDoc(categoriesRef, {
    name,
    nameNormalized: name.toLowerCase(),
    description,
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
};

// Update category
export const updateCategory = async (id, data) => {
  const name = data.name.trim();
  const description = (data.description || "").trim();

  if (!name) {
    throw new Error("Category name is required.");
  }

  if (await isCategoryNameTaken(name, id)) {
    throw new Error(
      `The category "${name}" already exists. Please choose another name.`
    );
  }

  return updateDoc(doc(db, "categories", id), {
    name,
    nameNormalized: name.toLowerCase(),
    description,
    updatedAt: serverTimestamp(),
  });
};

// Deactivate category
export const deactivateCategory = async (id) => {
  return updateDoc(doc(db, "categories", id), {
    status: "inactive",
    updatedAt: serverTimestamp(),
  });
};

// Reactivate category
export const reactivateCategory = async (id) => {
  return updateDoc(doc(db, "categories", id), {
    status: "active",
    updatedAt: serverTimestamp(),
  });
};
