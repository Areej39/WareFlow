
"use client";

import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { getCurrentUserToken } from "@/lib/auth";

// Perform a stock operation through the secure API
export const performStockOperation = async (data) => {
  const token = await getCurrentUserToken();

  if (!token) {
    throw new Error("Please sign in again.");
  }

  const response = await fetch("/api/stock", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.message || "Unable to complete stock operation."
    );
  }

  return result;
};

// Get recent stock transaction history
export const getStockTransactions = async () => {
  const transactionsRef = collection(db, "stockTransactions");

  const transactionsQuery = query(
    transactionsRef,
    orderBy("createdAt", "desc"),
    limit(100)
  );

  const snapshot = await getDocs(transactionsQuery);

  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }));
};
