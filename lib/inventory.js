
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

const inventoryRef = collection(db, "inventory");

// Get all inventory records
export const getInventory = async () => {
  const snapshot = await getDocs(inventoryRef);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
    // Treat older records without a status as active
    status: item.data().status ?? "active",
  }));
};

// Check whether an inventory record already exists
// This includes archived records to prevent duplicate records.
const inventoryExists = async (productId, warehouseId) => {
  const inventoryQuery = query(
    inventoryRef,
    where("productId", "==", productId),
    where("warehouseId", "==", warehouseId)
  );

  const snapshot = await getDocs(inventoryQuery);

  return !snapshot.empty;
};

// Create inventory record
export const createInventory = async (data) => {
  const {
    productId,
    warehouseId,
    reorderLevel,
  } = data;

  if (!productId || !warehouseId) {
    throw new Error("Please select a product and warehouse.");
  }

  const parsedReorderLevel = Number(reorderLevel);

  if (
    !Number.isInteger(parsedReorderLevel) ||
    parsedReorderLevel < 0
  ) {
    throw new Error("Reorder level must be a non-negative whole number.");
  }

  // Validate product
  const productSnapshot = await getDoc(
    doc(db, "products", productId)
  );

  if (!productSnapshot.exists()) {
    throw new Error("Selected product does not exist.");
  }

  const product = productSnapshot.data();

  if ((product.status ?? "active") !== "active") {
    throw new Error("Selected product is inactive.");
  }

  // Validate warehouse
  const warehouseSnapshot = await getDoc(
    doc(db, "warehouses", warehouseId)
  );

  if (!warehouseSnapshot.exists()) {
    throw new Error("Selected warehouse does not exist.");
  }

  const warehouse = warehouseSnapshot.data();

  if ((warehouse.status ?? "active") !== "active") {
    throw new Error("Selected warehouse is inactive.");
  }

  // Prevent duplicate product + warehouse records,
  // including records that are currently archived.
  if (await inventoryExists(productId, warehouseId)) {
    throw new Error(
      "An inventory record already exists for this product and warehouse. If it is archived, reactivate the existing record instead."
    );
  }

  const inventoryData = {
    productId,
    warehouseId,

    productName: product.name,
    sku: product.sku,
    categoryName: product.categoryName ?? "",

    warehouseName: warehouse.name,

    quantity: 0,
    reorderLevel: parsedReorderLevel,

    status: "active",

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  return await addDoc(inventoryRef, inventoryData);
};

// Update inventory settings
// Product and warehouse associations are not changed here.
export const updateInventory = async (id, data) => {
  if (!id) {
    throw new Error("Inventory record ID is required.");
  }

  const parsedReorderLevel = Number(data.reorderLevel);

  if (
    !Number.isInteger(parsedReorderLevel) ||
    parsedReorderLevel < 0
  ) {
    throw new Error("Reorder level must be a non-negative whole number.");
  }

  const inventorySnapshot = await getDoc(
    doc(db, "inventory", id)
  );

  if (!inventorySnapshot.exists()) {
    throw new Error("Inventory record not found.");
  }

  const inventory = inventorySnapshot.data();

  if ((inventory.status ?? "active") !== "active") {
    throw new Error("Archived inventory cannot be edited.");
  }

  await updateDoc(doc(db, "inventory", id), {
    reorderLevel: parsedReorderLevel,
    updatedAt: serverTimestamp(),
  });
};

// Archive inventory
// Only records with zero stock can be archived.
export const archiveInventory = async (id) => {
  if (!id) {
    throw new Error("Inventory record ID is required.");
  }

  const inventorySnapshot = await getDoc(
    doc(db, "inventory", id)
  );

  if (!inventorySnapshot.exists()) {
    throw new Error("Inventory record not found.");
  }

  const inventory = inventorySnapshot.data();

  if ((inventory.status ?? "active") !== "active") {
    throw new Error("This inventory record is already archived.");
  }

  if (Number(inventory.quantity) !== 0) {
    throw new Error(
      "You can only archive inventory records with zero stock."
    );
  }

  await updateDoc(doc(db, "inventory", id), {
    status: "inactive",
    updatedAt: serverTimestamp(),
  });
};

// Reactivate archived inventory
export const reactivateInventory = async (id) => {
  if (!id) {
    throw new Error("Inventory record ID is required.");
  }

  const inventorySnapshot = await getDoc(
    doc(db, "inventory", id)
  );

  if (!inventorySnapshot.exists()) {
    throw new Error("Inventory record not found.");
  }

  const inventory = inventorySnapshot.data();

  if ((inventory.status ?? "active") === "active") {
    throw new Error("This inventory record is already active.");
  }

  // Check whether the associated product still exists and is active
  const productSnapshot = await getDoc(
    doc(db, "products", inventory.productId)
  );

  if (!productSnapshot.exists()) {
    throw new Error(
      "This inventory record cannot be reactivated because its product no longer exists."
    );
  }

  const product = productSnapshot.data();

  if ((product.status ?? "active") !== "active") {
    throw new Error(
      "Reactivate the associated product before reactivating this inventory record."
    );
  }

  // Check whether the associated warehouse still exists and is active
  const warehouseSnapshot = await getDoc(
    doc(db, "warehouses", inventory.warehouseId)
  );

  if (!warehouseSnapshot.exists()) {
    throw new Error(
      "This inventory record cannot be reactivated because its warehouse no longer exists."
    );
  }

  const warehouse = warehouseSnapshot.data();

  if ((warehouse.status ?? "active") !== "active") {
    throw new Error(
      "Reactivate the associated warehouse before reactivating this inventory record."
    );
  }

  await updateDoc(doc(db, "inventory", id), {
    status: "active",
    updatedAt: serverTimestamp(),
  });
};
