export const DEFAULT_GTM_ID = "GTM-K6K78RX6";
export const DEFAULT_GOOGLE_ADS_ID = "AW-18641390752";

const ZERO_DECIMAL_CURRENCIES = new Set([
  "bif",
  "clp",
  "djf",
  "gnf",
  "jpy",
  "kmf",
  "krw",
  "mga",
  "pyg",
  "rwf",
  "ugx",
  "vnd",
  "vuv",
  "xaf",
  "xof",
  "xpf",
]);

export function gtmContainerId() {
  return String(process.env.NEXT_PUBLIC_GTM_ID || DEFAULT_GTM_ID).trim();
}

export function googleAdsConversionSendTo() {
  return String(process.env.NEXT_PUBLIC_GOOGLE_ADS_CONVERSION_SEND_TO || "").trim();
}

function firstHostname(value) {
  return String(value || "")
    .split(",")[0]
    .split(":")[0]
    .trim()
    .toLowerCase();
}

export function builderAppHostnames() {
  const hosts = new Set(["localhost", "127.0.0.1"]);
  const appHostname = (process.env.APP_HOSTNAME || "").split(":")[0].trim().toLowerCase();
  if (appHostname) hosts.add(appHostname);

  const railwayAppDomain = process.env.RAILWAY_PUBLIC_DOMAIN || process.env.RAILWAY_STATIC_URL;
  if (railwayAppDomain) {
    const host = String(railwayAppDomain).replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
    if (host) hosts.add(host);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  if (appUrl) {
    try {
      const host = new URL(appUrl).hostname.toLowerCase();
      if (host) hosts.add(host);
    } catch {
      // ignore invalid NEXT_PUBLIC_APP_URL
    }
  }
  return hosts;
}

export function isBuilderAppHost(hostname) {
  const host = firstHostname(hostname);
  return Boolean(host) && builderAppHostnames().has(host);
}

export function stripeAmountToMajorUnits(amount, currency) {
  const cents = Number(amount);
  if (!Number.isFinite(cents)) return 0;
  const code = String(currency || "usd").trim().toLowerCase();
  if (ZERO_DECIMAL_CURRENCIES.has(code)) return cents;
  return Math.round(cents) / 100;
}

export function subscriptionIdFromInvoice(invoice) {
  if (!invoice) return "";
  if (typeof invoice.subscription === "string") return invoice.subscription;
  if (invoice.subscription?.id) return invoice.subscription.id;
  const parent = invoice.parent?.subscription_details?.subscription;
  if (typeof parent === "string") return parent;
  if (parent?.id) return parent.id;
  return "";
}

export function paymentIntentIdFromInvoice(invoice) {
  if (!invoice) return "";
  if (typeof invoice.payment_intent === "string") return invoice.payment_intent;
  if (invoice.payment_intent?.id) return invoice.payment_intent.id;
  return "";
}

export function invoiceUserIdHint(invoice) {
  const candidates = [
    invoice?.metadata?.userId,
    invoice?.subscription_details?.metadata?.userId,
    invoice?.parent?.subscription_details?.metadata?.userId,
  ];
  for (const value of candidates) {
    const id = Number(value);
    if (Number.isFinite(id) && id > 0) return id;
  }
  return null;
}

/**
 * First paid subscription invoice only.
 * Renewals, $0 invoices, trials, and unpaid invoices return null.
 */
export function paidSubscriptionConversionFromInvoice(invoice) {
  if (!invoice || typeof invoice !== "object") return null;
  if (String(invoice.status || "").toLowerCase() !== "paid") return null;
  if (invoice.paid === false) return null;

  const amountPaid = Number(invoice.amount_paid || 0);
  if (!(amountPaid > 0)) return null;

  const billingReason = String(invoice.billing_reason || "").trim();
  if (billingReason !== "subscription_create") return null;

  const stripeInvoiceId = String(invoice.id || "").trim();
  if (!stripeInvoiceId) return null;

  const currency = String(invoice.currency || "usd").trim().toUpperCase();
  return {
    stripeInvoiceId,
    paymentIntentId: paymentIntentIdFromInvoice(invoice),
    subscriptionId: subscriptionIdFromInvoice(invoice),
    amountPaid,
    value: stripeAmountToMajorUnits(amountPaid, currency),
    currency,
    billingReason,
    billingInterval:
      invoice.lines?.data?.[0]?.price?.recurring?.interval === "year" ? "yearly" : "monthly",
  };
}
