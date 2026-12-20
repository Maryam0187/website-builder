import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  isBuilderAppHost,
  paidSubscriptionConversionFromInvoice,
  stripeAmountToMajorUnits,
} from "../src/lib/google-ads.js";

describe("paid subscription Ads conversions", () => {
  test("records a first paid monthly invoice", () => {
    const conversion = paidSubscriptionConversionFromInvoice({
      id: "in_monthly_1",
      status: "paid",
      paid: true,
      amount_paid: 900,
      currency: "usd",
      billing_reason: "subscription_create",
      payment_intent: "pi_123",
      subscription: "sub_123",
      lines: { data: [{ price: { recurring: { interval: "month" } } }] },
    });

    assert.equal(conversion.stripeInvoiceId, "in_monthly_1");
    assert.equal(conversion.value, 9);
    assert.equal(conversion.currency, "USD");
    assert.equal(conversion.billingInterval, "monthly");
    assert.equal(conversion.paymentIntentId, "pi_123");
  });

  test("records a first paid yearly invoice", () => {
    const conversion = paidSubscriptionConversionFromInvoice({
      id: "in_yearly_1",
      status: "paid",
      amount_paid: 9000,
      currency: "usd",
      billing_reason: "subscription_create",
      parent: { subscription_details: { subscription: "sub_year" } },
      lines: { data: [{ price: { recurring: { interval: "year" } } }] },
    });

    assert.equal(conversion.value, 90);
    assert.equal(conversion.billingInterval, "yearly");
    assert.equal(conversion.subscriptionId, "sub_year");
  });

  test("excludes renewals, failed or unpaid invoices, trials, and $0 invoices", () => {
    assert.equal(
      paidSubscriptionConversionFromInvoice({
        id: "in_renewal",
        status: "paid",
        amount_paid: 900,
        currency: "usd",
        billing_reason: "subscription_cycle",
      }),
      null,
    );
    assert.equal(
      paidSubscriptionConversionFromInvoice({
        id: "in_failed",
        status: "open",
        amount_paid: 0,
        currency: "usd",
        billing_reason: "subscription_create",
      }),
      null,
    );
    assert.equal(
      paidSubscriptionConversionFromInvoice({
        id: "in_trial",
        status: "paid",
        amount_paid: 0,
        currency: "usd",
        billing_reason: "subscription_create",
      }),
      null,
    );
  });

  test("converts Stripe amounts and limits the tag to the builder host", () => {
    assert.equal(stripeAmountToMajorUnits(1900, "usd"), 19);
    assert.equal(stripeAmountToMajorUnits(500, "jpy"), 500);
    assert.equal(isBuilderAppHost("localhost:3000"), true);
    assert.equal(isBuilderAppHost("bakery.technonairebuilder.com"), false);
  });
});
