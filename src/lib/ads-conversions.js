import { query } from "@/lib/db";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import {
  invoiceUserIdHint,
  paidSubscriptionConversionFromInvoice,
  paymentIntentIdFromInvoice,
  subscriptionIdFromInvoice,
} from "@/lib/google-ads";

async function resolveUserId(invoice) {
  const hinted = invoiceUserIdHint(invoice);
  if (hinted) return hinted;

  const customerId =
    typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id || "";
  if (customerId) {
    const { rows } = await query(
      `SELECT id FROM users WHERE stripe_customer_id = $1 LIMIT 1`,
      [customerId],
    );
    if (rows[0]) return Number(rows[0].id);
  }

  const subscriptionId = subscriptionIdFromInvoice(invoice);
  if (subscriptionId && isStripeConfigured()) {
    try {
      const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
      const metaUserId = Number(subscription.metadata?.userId);
      if (Number.isFinite(metaUserId) && metaUserId > 0) return metaUserId;
      const subCustomer =
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer?.id || "";
      if (subCustomer) {
        const { rows } = await query(
          `SELECT id FROM users WHERE stripe_customer_id = $1 LIMIT 1`,
          [subCustomer],
        );
        if (rows[0]) return Number(rows[0].id);
      }
    } catch (error) {
      console.warn("Could not resolve the subscription for an Ads conversion:", error.message);
    }
  }

  return null;
}

export async function recordPaidSubscriptionConversion(invoice) {
  const conversion = paidSubscriptionConversionFromInvoice(invoice);
  if (!conversion) return null;

  const userId = await resolveUserId(invoice);
  if (!userId) {
    console.warn("Skipped Ads conversion; no user for invoice", conversion.stripeInvoiceId);
    return null;
  }

  const { rows } = await query(
    `
      INSERT INTO ads_conversions (
        user_id,
        stripe_invoice_id,
        payment_intent_id,
        subscription_id,
        amount_paid,
        value,
        currency,
        billing_interval,
        billing_reason
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (stripe_invoice_id) DO NOTHING
      RETURNING *
    `,
    [
      userId,
      conversion.stripeInvoiceId,
      conversion.paymentIntentId || null,
      conversion.subscriptionId || null,
      conversion.amountPaid,
      conversion.value,
      conversion.currency,
      conversion.billingInterval,
      conversion.billingReason,
    ],
  );

  return rows[0] || null;
}

function publicConversion(row) {
  if (!row) return null;
  return {
    transactionId: row.stripe_invoice_id,
    value: Number(row.value),
    currency: row.currency,
    billingInterval: row.billing_interval,
    alreadySent: Boolean(row.sent_at),
  };
}

export async function findConversionForUser(userId, { paymentIntentId, subscriptionId, sessionId } = {}) {
  const ownerId = Number(userId);
  if (!Number.isFinite(ownerId)) return null;

  let paymentIntent = String(paymentIntentId || "").trim();
  let subscription = String(subscriptionId || "").trim();
  const checkoutSessionId = String(sessionId || "").trim();

  if (checkoutSessionId && isStripeConfigured() && (!paymentIntent || !subscription)) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(checkoutSessionId);
      if (!subscription) {
        subscription =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id || "";
      }
      if (!paymentIntent) {
        paymentIntent =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || "";
      }
      if (!subscription && session.invoice) {
        const invoiceId = typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
        if (invoiceId) {
          const invoice = await getStripe().invoices.retrieve(invoiceId);
          subscription = subscription || subscriptionIdFromInvoice(invoice);
          paymentIntent = paymentIntent || paymentIntentIdFromInvoice(invoice);
        }
      }
    } catch (error) {
      console.warn("Could not read the checkout session for an Ads conversion:", error.message);
    }
  }

  if (!paymentIntent && !subscription) return null;

  const { rows } = await query(
    `
      SELECT *
      FROM ads_conversions
      WHERE user_id = $1
        AND (
          ($2 <> '' AND payment_intent_id = $2)
          OR ($3 <> '' AND subscription_id = $3)
        )
      ORDER BY id DESC
      LIMIT 1
    `,
    [ownerId, paymentIntent, subscription],
  );

  return publicConversion(rows[0] || null);
}

export async function markConversionSent(userId, transactionId) {
  const ownerId = Number(userId);
  const invoiceId = String(transactionId || "").trim();
  if (!Number.isFinite(ownerId) || !invoiceId) return null;

  const { rows } = await query(
    `
      UPDATE ads_conversions
      SET sent_at = COALESCE(sent_at, now())
      WHERE user_id = $1 AND stripe_invoice_id = $2
      RETURNING *
    `,
    [ownerId, invoiceId],
  );
  return publicConversion(rows[0] || null);
}
