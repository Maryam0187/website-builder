"use client";

function conversionSendTo() {
  return String(process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_SEND_TO || "").trim();
}

export function pushPaidSubscriptionConversion(conversion) {
  if (!conversion?.transactionId || conversion.alreadySent) return false;
  if (typeof window === "undefined") return false;

  const storageKey = `tn_ads_purchase_${conversion.transactionId}`;
  try {
    if (window.sessionStorage.getItem(storageKey)) return false;
  } catch {
    // sessionStorage can be blocked; still send once from this page load
  }

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: "purchase",
    transaction_id: conversion.transactionId,
    value: conversion.value,
    currency: conversion.currency,
    billing_interval: conversion.billingInterval || "",
  });

  const sendTo = conversionSendTo();
  if (sendTo && typeof window.gtag === "function") {
    window.gtag("event", "conversion", {
      send_to: sendTo,
      value: conversion.value,
      currency: conversion.currency,
      transaction_id: conversion.transactionId,
    });
  }

  try {
    window.sessionStorage.setItem(storageKey, "1");
  } catch {
    // ignore
  }
  return true;
}

export async function reportPaidSubscriptionConversion({
  paymentIntentId = "",
  subscriptionId = "",
  sessionId = "",
} = {}) {
  const params = new URLSearchParams();
  if (paymentIntentId) params.set("paymentIntent", paymentIntentId);
  if (subscriptionId) params.set("subscriptionId", subscriptionId);
  if (sessionId) params.set("sessionId", sessionId);
  if (![...params.keys()].length) return null;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const res = await fetch(`/api/billing/ads-conversion?${params.toString()}`, {
      method: "GET",
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return null;
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.conversion) {
      if (!data.conversion.alreadySent) {
        pushPaidSubscriptionConversion(data.conversion);
        await fetch("/api/billing/ads-conversion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transactionId: data.conversion.transactionId }),
        }).catch(() => {});
      }
      return data.conversion;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return null;
}
