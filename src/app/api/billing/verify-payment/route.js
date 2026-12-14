import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { confirmPaidSubscription, getPlan } from "@/lib/billing";

/**
 * POST /api/billing/verify-payment
 * 
 * Verifies PaymentIntent status and creates subscription
 */
export async function POST(request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 503 });
  }

  const user = await requireUser(["owner"]);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const paymentIntentId = String(body.paymentIntent || "").trim();
    const subscriptionId = String(body.subscriptionId || "").trim();
    const planId = String(body.planId || "starter").trim();
    const mode = String(body.mode || "subscribe").trim();

    if (!paymentIntentId && !subscriptionId) {
      return NextResponse.json({ error: "Missing payment intent ID" }, { status: 400 });
    }

    const stripe = getStripe();
    const plan = getPlan(planId);

    if (!plan || !plan.priceCents || plan.priceCents <= 0) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    let paymentIntent = null;
    if (paymentIntentId) {
      paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      if (paymentIntent.status !== "succeeded") {
        return NextResponse.json(
          { error: `Payment ${paymentIntent.status}. Please try again.` },
          { status: 400 }
        );
      }

      const paymentMethodId = paymentIntent.payment_method;
      const customerId = paymentIntent.customer;
      if (customerId && paymentMethodId) {
        await stripe.customers.update(customerId, {
          invoice_settings: {
            default_payment_method: paymentMethodId,
          },
        });
      }
    }

    let discountId = Number(paymentIntent?.metadata?.discountId);
    let resolvedSubscriptionId = subscriptionId || paymentIntent?.metadata?.subscriptionId || "";
    if (!discountId && paymentIntent) {
      const invoiceRef = paymentIntent.invoice;
      const invoiceId = typeof invoiceRef === "string" ? invoiceRef : invoiceRef?.id;
      if (invoiceId) {
        try {
          const invoice = await stripe.invoices.retrieve(invoiceId);
          const subRef = invoice.subscription || invoice.parent?.subscription_details?.subscription;
          const subId = typeof subRef === "string" ? subRef : subRef?.id;
          if (subId) {
            const sub = typeof subRef === "object" && subRef?.metadata
              ? subRef
              : await stripe.subscriptions.retrieve(subId);
            discountId = Number(sub.metadata?.discountId);
            resolvedSubscriptionId = resolvedSubscriptionId || sub.id;
          }
        } catch (lookupError) {
          console.warn("Could not read the discount from the invoice:", lookupError.message);
        }
      }
    }
    if (discountId) {
      try {
        const { redeemDiscount } = await import("@/lib/discounts");
        await redeemDiscount(discountId, user.id, resolvedSubscriptionId || null);
      } catch (redeemError) {
        console.error("Discount redemption failed:", redeemError);
      }
    }

    const activated = await confirmPaidSubscription(user.id, {
      subscriptionId: resolvedSubscriptionId,
      paymentIntentId,
      mode,
    });
    const activePlan = getPlan(activated?.planId || planId);

    return NextResponse.json({
      success: true,
      message: mode === "buy-slot"
        ? "Website added. Name it to create it."
        : "Your subscription is now active",
      plan: {
        id: activePlan.id,
        name: activePlan.name,
        priceLabel: activePlan.priceLabel,
      },
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to verify payment" },
      { status: 500 }
    );
  }
}
