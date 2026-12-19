
"use client";

import { auth } from "@/lib/firebase";

const PURCHASE_ORDERS_API = "/api/purchase-orders";

async function getAuthHeaders() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in again.");
  }

  const token = await user.getIdToken();

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export const getPurchaseOrders = async () => {
  const headers = await getAuthHeaders();

  const response = await fetch(PURCHASE_ORDERS_API, {
    method: "GET",
    headers,
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to load purchase orders.");
  }

  return data.orders || [];
};

export const createPurchaseOrder = async (purchaseOrderData) => {
  const headers = await getAuthHeaders();

  const response = await fetch(PURCHASE_ORDERS_API, {
    method: "POST",
    headers,
    body: JSON.stringify(purchaseOrderData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to create purchase order.");
  }

  return data.order;
};

export const markPurchaseOrderAsOrdered = async (orderId) => {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${PURCHASE_ORDERS_API}/${orderId}/order`,
    {
      method: "PATCH",
      headers,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to confirm purchase order.");
  }

  return data.order;
};

export const receivePurchaseOrderItems = async (orderId, items) => {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${PURCHASE_ORDERS_API}/${orderId}/receive`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({ items }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Unable to receive purchase order items."
    );
  }

  return data.order;
};

export const cancelPurchaseOrder = async (orderId, reason = "") => {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${PURCHASE_ORDERS_API}/${orderId}/cancel`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({ reason }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Unable to cancel purchase order.");
  }

  return data.order;
};
