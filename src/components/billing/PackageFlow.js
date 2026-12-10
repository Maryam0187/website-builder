"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PlanChangeDialog from "@/components/billing/PlanChangeDialog";
import AddPaymentMethodDialog from "@/components/billing/AddPaymentMethodDialog";
import ProContactDialog from "@/components/billing/ProContactDialog";
import {
  formatRegionAmount,
  offerFits,
  offerPhrase,
  pickOffer,
  savingsFor,
  withRegionPricing,
} from "@/lib/plan-price-label";

const PACKAGE_REGION = "usa";

function formatMoney(cents) {
  return `$${((Number(cents) || 0) / 100).toFixed(0)}`;
}

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function daysUntil(value) {
  if (!value) return null;
  const end = new Date(value).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - Date.now()) / 86400000));
}

function amountForOffer(offer, interval) {
  if (!offer) return null;
  if (interval === "yearly" && offer.yearlyValueAmount != null && offer.yearlyValueAmount !== "") {
    return { ...offer, valueAmount: Number(offer.yearlyValueAmount) };
  }
  return offer;
}

function launchOfferFor(offers, planId, interval, cents) {
  const fitting = (offers || [])
    .map((offer) => amountForOffer(offer, interval))
    .filter((offer) => offerFits(offer, planId, interval));
  const specific = fitting.filter((offer) => offer.billingInterval === interval);
  const pool = specific.length ? specific : fitting;
  return pool.reduce((best, offer) => {
    if (!best) return offer;
    return savingsFor(cents, offer) > savingsFor(cents, best) ? offer : best;
  }, null);
}

function bannerOfferFor(offers, interval) {
  const fitting = (offers || [])
    .map((offer) => amountForOffer(offer, interval))
    .filter((offer) => offer?.valueType && (!offer.billingInterval || offer.billingInterval === interval));
  const specific = fitting.filter((offer) => offer.billingInterval === interval);
  return specific[0] || fitting[0] || null;
}

function planRank(plan) {
  return Number(plan?.rank) || 0;
}

function normalizeCurrentPlanId(planId) {
  const id = String(planId || "").toLowerCase();
  if (id === "live") return "custom";
  return id;
}

const CONTACT_EMAIL = "info@technonaire.com";

function AddonCard({ item, badge, actionLabel, actionHref, onAction, busy, disabled, current, primary }) {
  const actionClassName = primary
    ? "mt-5 whitespace-nowrap rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-2.5 text-center text-sm font-semibold text-white hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
    : "mt-5 whitespace-nowrap rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-center text-sm font-semibold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-50";

  return (
    <div
      className={`flex flex-col rounded-2xl border p-5 ${
        current
          ? "border-emerald-400/40 bg-emerald-500/10"
          : "border-white/10 bg-[#07122a]/80"
      }`}
    >
      {badge ? (
        <p className="text-xs font-semibold tracking-[0.12em] text-blue-200/60 uppercase">{badge}</p>
      ) : null}
      <h3 className={`${badge ? "mt-2" : ""} font-[family-name:var(--font-display)] text-xl font-semibold text-white`}>{item.name}</h3>
      {item.compareAtLabel ? (
        <p className="mt-2 text-sm text-blue-200/60 line-through">{item.compareAtLabel}</p>
      ) : null}
      <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-cyan-100">{item.priceLabel}</p>
      {item.yearlyNote ? (
        <p className="mt-2 inline-flex w-fit rounded-full bg-cyan-400 px-3 py-1 text-sm font-bold text-[#041018]">
          {item.yearlyNote}
        </p>
      ) : null}
      {item.offerNote ? (
        <p className="mt-1 text-xs font-medium text-cyan-200">{item.offerNote}</p>
      ) : null}
      <p className="mt-2 text-sm leading-6 text-blue-100/80">{item.description}</p>
      <ul className="mt-4 flex-1 space-y-1.5 text-sm text-blue-100">
        {(item.highlights || []).slice(0, 3).map((line) => (
          <li key={line}>· {line}</li>
        ))}
      </ul>
      {current && !actionLabel ? (
        <p className="mt-5 whitespace-nowrap rounded-full border border-emerald-400/30 px-4 py-2.5 text-center text-sm font-semibold text-emerald-200">
          {item?.id === "free"
            ? "Current · default"
            : item?.category === "service"
              ? "Paid · we’ll handle it"
              : "Active"}
        </p>
      ) : actionHref && actionLabel ? (
        <a href={actionHref} className={actionClassName}>
          {actionLabel}
        </a>
      ) : actionLabel ? (
        <button
          type="button"
          disabled={busy || disabled}
          onClick={onAction}
          className={actionClassName}
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default function PackageFlow({
  billing,
  invoices = [],
  busy,
  message,
  onAction,
  onContactUs,
  onCreateSiteRequest,
  sites = [],
  regionPrices = null,
  view = "all",
}) {
  const [showSlotPicker, setShowSlotPicker] = useState(false);
  const [planChangePrompt, setPlanChangePrompt] = useState(null);
  const [showAddPaymentDialog, setShowAddPaymentDialog] = useState(false);
  const [showProContactDialog, setShowProContactDialog] = useState(false);
  const [pendingPurchase, setPendingPurchase] = useState(null);
  const [billingInterval, setBillingInterval] = useState("yearly");
  const [launchOffers, setLaunchOffers] = useState([]);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pricing/launch-promotion")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setLaunchOffers(data.offers || (data.offer ? [data.offer] : []));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const subStatus = billing?.subscriptionStatus || "none";
  const paidActive = Boolean(billing?.subscriptionActive);
  const allPlans = billing?.plans || [];
  const siteSlots = Math.max(1, Number(billing?.siteSlots) || 1);
  const sitesUsed =
    billing?.sitesUsed == null ? null : Math.max(0, Number(billing.sitesUsed) || 0);
  const canCreateSite = Boolean(billing?.canCreateSite);
  const canBuyAddon = billing?.canBuyAddon !== false && siteSlots < 2;
  const stripe = Boolean(billing?.stripeEnabled);
  const canceling = subStatus === "canceled" && paidActive;
  const showPlan = view === "all" || view === "plan";
  const showBilling = view === "all" || view === "billing";

  const currentPlanId = paidActive
    ? normalizeCurrentPlanId(billing?.planId)
    : "free";
  const hasFreeWebsite = (sites || []).some((item) => {
    const raw = String(item.planId || "free").toLowerCase();
    const sitePlanId = raw === "live" ? "custom" : raw;
    const oldest = (sites || []).reduce((current, candidate) => {
      if (!current) return candidate;
      const currentTime = new Date(current.createdAt || 0).getTime();
      const candidateTime = new Date(candidate.createdAt || 0).getTime();
      if (candidateTime < currentTime) return candidate;
      if (candidateTime === currentTime && candidate.id < current.id) return candidate;
      return current;
    }, null);
    const inheritsAccount = (!sitePlanId || sitePlanId === "free") && oldest?.id === item.id;
    if (inheritsAccount) return currentPlanId === "free";
    return !sitePlanId || sitePlanId === "free";
  });

  const currentPlan =
    allPlans.find((p) => p.id === currentPlanId) || allPlans.find((p) => p.id === "free");
  const currentRank = planRank(currentPlan);
  const monthlyPlanIds = new Set(["starter", "custom", "domain", "pro"]);
  const purchaseExtra = {
    billingInterval,
    couponCode: "",
  };
  const bannerOffer = bannerOfferFor(launchOffers, billingInterval);
  const shopPackages = (
    billing?.shopPackages?.length > 0
      ? billing.shopPackages
      : allPlans.filter((p) => p.id === "free" || monthlyPlanIds.has(p.id))
  ).map((plan) => {
    const priced = withRegionPricing(plan, PACKAGE_REGION, regionPrices, billingInterval);
    if (!priced || priced.priceLabel === "Contact us" || !(Number(priced.priceCents) > 0)) return priced;
    const offer = pickOffer(
      launchOfferFor(launchOffers, priced.id, billingInterval, priced.priceCents),
      null,
      priced.id,
      billingInterval,
      priced.priceCents,
    );
    const saved = savingsFor(priced.priceCents, offer);
    if (!offer || saved <= 0) return priced;
    const finalCents = Math.max(0, priced.priceCents - saved);
    const period = billingInterval === "yearly" ? "year" : "month";
    return {
      ...priced,
      compareAtLabel: priced.priceLabel,
      priceCents: finalCents,
      priceLabel: formatRegionAmount(finalCents, priced.currency || "USD", {
        per: finalCents > 0 ? period : null,
      }),
      offerNote: offerPhrase(offer),
    };
  });
  const pricedCurrentPlan = withRegionPricing(currentPlan, PACKAGE_REGION, regionPrices);
  const planRankById = { starter: 1, custom: 2, live: 2, domain: 3, pro: 4 };

  const statusLabel = canceling ? "Expiring soon" : paidActive ? "Active" : "Free";
  const periodEndLabel = formatDate(billing?.currentPeriodEnd);
  const daysLeft = daysUntil(billing?.currentPeriodEnd);
  const paidInvoices = invoices.filter((inv) => inv.status === "paid");

  return (
    <div className="space-y-10">
      {showPlan ? (
        <>
          <section
            className={`w-full max-w-md rounded-2xl border p-5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] ${
              canceling
                ? "border-amber-300/40 bg-amber-400/10"
                : "border-white/10 bg-[#07122a]/80"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold tracking-[0.12em] text-blue-200/60 uppercase">
                Current plan
              </p>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  canceling
                    ? "bg-amber-300 text-[#3b2204]"
                    : paidActive
                      ? "bg-emerald-400/20 text-emerald-100"
                      : "bg-white/10 text-blue-100"
                }`}
              >
                {statusLabel}
              </span>
            </div>
            <h2 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-semibold text-white">
              {paidActive ? currentPlan?.name || billing?.planName || "Paid" : "Free"}
              <span className="ml-2 text-cyan-100">
                {paidActive ? pricedCurrentPlan?.priceLabel || billing?.priceLabel || "" : "$0"}
              </span>
            </h2>
            <p className="mt-2 text-sm leading-6 text-blue-100/80">
              {canceling
                ? `Active until ${periodEndLabel}${
                    daysLeft != null
                      ? daysLeft === 0
                        ? ", ending today"
                        : daysLeft === 1
                          ? ", 1 day left"
                          : `, ${daysLeft} days left`
                      : ""
                  }. Then it returns to Free.`
                : paidActive
                  ? `${billing?.currentPeriodEnd ? `Renews ${periodEndLabel}` : "Renews at the end of this period"}${
                      billing?.cardOnFile?.label ? ` · ${billing.cardOnFile.label}` : ""
                    }.`
                  : "One website, all templates, and you can switch anytime."}
            </p>
            <p className="mt-3 text-sm text-blue-100/80">
              {sitesUsed == null
                ? `${siteSlots} website slot${siteSlots === 1 ? "" : "s"}`
                : `${sitesUsed} of ${siteSlots} website slots`}
              {billing?.liveSites != null ? ` · ${billing.liveSites} live` : ""}
            </p>

            {paidActive && !canceling ? (
              <div className="mt-4 border-t border-white/10 pt-4">
                {confirmCancel ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-xl text-sm leading-6 text-blue-100/80">
                      Cancel at the end of this period ({periodEndLabel})? You keep this plan until then, then return to Free.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmCancel(false)}
                        className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/5 disabled:opacity-60"
                      >
                        Keep plan
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmCancel(false);
                          onAction("cancel");
                        }}
                        className="rounded-full border border-rose-300/50 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-500/25 disabled:opacity-60"
                      >
                        {busy ? "Canceling…" : "Cancel plan"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmCancel(true)}
                    className="rounded-full border border-rose-300/40 px-4 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-500/10 disabled:opacity-60"
                  >
                    Cancel plan
                  </button>
                )}
              </div>
            ) : null}
          </section>

          {showPlan && message && !showBilling ? (
            <p className="text-sm text-cyan-200">{message}</p>
          ) : null}

          <div>
            <div>
              <div className="flex flex-wrap items-center gap-4">
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-white">Choose a package</h2>
              <div
                role="group"
                aria-label="Billing period"
                className="inline-flex h-10 items-center rounded-full border border-white/10 bg-[#040b1a] p-1"
              >
                <button
                  type="button"
                  onClick={() => setBillingInterval("monthly")}
                  className={`h-8 rounded-full px-4 text-sm font-semibold leading-none ${
                    billingInterval === "monthly" ? "bg-white text-[#041018]" : "text-blue-100 hover:text-white"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingInterval("yearly")}
                  className={`inline-flex h-8 items-center gap-2 rounded-full px-4 text-sm font-semibold leading-none ${
                    billingInterval === "yearly" ? "bg-white text-[#041018]" : "text-blue-100 hover:text-white"
                  }`}
                >
                  Yearly
                  <span
                    className={`text-[10px] font-bold leading-none tracking-wide whitespace-nowrap ${
                      billingInterval === "yearly" ? "text-cyan-700" : "text-cyan-300"
                    }`}
                  >
                    2 months free
                  </span>
                </button>
              </div>
              </div>
              <p className="mt-1 text-sm text-blue-100/80">
                {paidActive
                  ? "Switch anytime. Prices are in US dollars."
                  : "You’re on Free. Pick a package when you want to publish."}
              </p>
            </div>
            {bannerOffer?.valueType ? (
              <div className="relative mt-5 w-full overflow-hidden rounded-2xl border border-cyan-200/40 px-4 py-4 sm:w-1/2 sm:px-5 sm:py-4">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 55% 140% at 8% 50%, rgba(34,211,238,0.35), transparent 60%), radial-gradient(ellipse 50% 140% at 92% 50%, rgba(239,68,68,0.38), transparent 58%), linear-gradient(105deg, #071426 0%, #0c3a66 48%, #3f1220 100%)",
                  }}
                />
                <div className="relative flex items-center gap-3 sm:gap-6">
                  <img
                    src="/offers/offer-gift-box.jpg"
                    alt=""
                    className="h-16 w-16 shrink-0 object-cover sm:h-20 sm:w-20"
                    style={{
                      maskImage: "radial-gradient(circle, black 58%, transparent 78%)",
                      WebkitMaskImage: "radial-gradient(circle, black 58%, transparent 78%)",
                    }}
                  />
                  <div className="min-w-0 flex-1 text-center">
                    <p className="text-xs font-bold tracking-[0.18em] text-cyan-100 uppercase">
                      Special offer
                    </p>
                    <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-white">
                      {offerPhrase(bannerOffer)}
                    </p>
                    <p className="mt-2 inline-flex rounded-full bg-white/15 px-3 py-1 text-sm text-white">
                      One time per customer
                      {bannerOffer.daysRemaining != null
                        ? ` · Ends in ${bannerOffer.daysRemaining} day${bannerOffer.daysRemaining === 1 ? "" : "s"}`
                        : ""}
                    </p>
                  </div>
                  <img
                    src="/offers/offer-gift-red.jpg"
                    alt=""
                    className="h-16 w-16 shrink-0 object-cover sm:h-20 sm:w-20"
                    style={{
                      maskImage: "radial-gradient(circle, black 58%, transparent 78%)",
                      WebkitMaskImage: "radial-gradient(circle, black 58%, transparent 78%)",
                    }}
                  />
                </div>
              </div>
            ) : null}
            <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {shopPackages.map((item) => {
                if (item.id === "free" || item.billingType === "included") {
                  return (
                    <AddonCard
                      key={item.id}
                      item={item}
                      badge={!paidActive ? "Your plan" : "Default"}
                      current={!paidActive}
                      actionLabel={null}
                    />
                  );
                }

                // Pro plan is contact-only
                if (item.id === "pro" || item.contactOnly) {
                  return (
                    <AddonCard
                      key={item.id}
                      item={item}
                      badge="Enterprise"
                      current={false}
                      primary
                      actionLabel="Contact us"
                      busy={busy}
                      disabled={false}
                      onAction={() => setShowProContactDialog(true)}
                    />
                  );
                }
                
                const isCurrent = paidActive && currentPlanId === item.id;
                const itemRank = planRankById[item.id] || 0;
                const isUpgrade = paidActive && itemRank > currentRank;
                const isDowngrade = paidActive && itemRank < currentRank;
                const liveQty = Math.max(1, Number(billing?.liveSites) || 1);
                const currentCents = Number(pricedCurrentPlan?.priceCents) || 0;
                const itemCents = Number(item.priceCents) || 0;
                const differenceCents = Math.max(0, (itemCents - currentCents) * liveQty);
                let actionLabel = null;
                let primary = false;
                if (stripe) {
                  if (isCurrent && canceling) {
                    actionLabel = "Keep this plan";
                    primary = true;
                  } else if (isUpgrade) {
                    actionLabel = `Upgrade · +${formatMoney(differenceCents)} now`;
                    primary = true;
                  } else if (!isCurrent && !canceling) {
                    actionLabel = isDowngrade ? `Switch to ${item.name}` : `Choose ${item.name}`;
                    primary = !isDowngrade;
                  }
                }
                return (
                  <AddonCard
                    key={item.id}
                    item={item}
                    badge={isCurrent && !canceling ? "Your plan" : isUpgrade ? "Upgrade" : isDowngrade ? "Smaller plan" : null}
                    current={isCurrent && !canceling}
                    primary={primary}
                    actionLabel={actionLabel}
                    busy={busy}
                    disabled={!stripe}
                    onAction={() => {
                      if (isCurrent && canceling) {
                        setPlanChangePrompt({
                          planId: item.id,
                          title: `Keep ${item.name}?`,
                          description:
                            "We’ll stop the cancellation. Billing continues on this plan.",
                          confirmLabel: "Keep this plan",
                        });
                        return;
                      }
                      if (isUpgrade) {
                        const card = billing?.cardOnFile;
                        const hasCard = Boolean(billing?.hasCardOnFile && card?.label);
                        if (!hasCard || billingInterval === "yearly") {
                          onAction(billingInterval === "yearly" && hasCard ? "subscribe" : "checkout", item.id, purchaseExtra);
                          return;
                        }
                        setPlanChangePrompt({
                          planId: item.id,
                          mode: "upgrade",
                          title: `Upgrade to ${item.name}?`,
                          description: canceling
                            ? `We’ll stop the cancellation. Confirm to charge ${formatMoney(differenceCents)} now on your saved card (the difference). Starting next month you’ll be billed ${item.priceLabel}.`
                            : `Confirm to charge ${formatMoney(differenceCents)} now on your saved card (the difference). Starting next month you’ll be billed ${item.priceLabel}.`,
                          confirmLabel: `Charge ${formatMoney(differenceCents)} & upgrade`,
                          requireChargeConfirm: true,
                          chargeConfirmLabel: `I confirm charging ${formatMoney(differenceCents)} to ${card.label}`,
                          cardLabel: card.label,
                          changeCardOnly: false,
                        });
                        return;
                      }
                      if (isDowngrade) {
                        setPlanChangePrompt({
                          planId: item.id,
                          title: `Switch to ${item.name}?`,
                          description: `No charge now. Your plan switches to ${item.name} and starting next month you’ll be billed ${item.priceLabel}.`,
                          confirmLabel: `Switch to ${item.name}`,
                        });
                        return;
                      }
                      // For initial subscribe, check if user has card
                      const card = billing?.cardOnFile;
                      const hasCard = Boolean(billing?.hasCardOnFile && card?.label);
                      if (!hasCard) {
                        onAction("checkout", item.id, purchaseExtra);
                        return;
                      }
                      const periodWord = billingInterval === "yearly" ? "yearly" : "monthly";
                      setPlanChangePrompt({
                        planId: item.id,
                        mode: "subscribe",
                        title: `Subscribe to ${item.name}?`,
                        description: `Confirm to charge ${item.priceLabel} now on your saved card. You'll be billed ${periodWord}.`,
                        confirmLabel: `Subscribe · ${item.priceLabel}`,
                        requireChargeConfirm: true,
                        chargeConfirmLabel: `I confirm charging ${item.priceLabel} to ${card.label}`,
                        cardLabel: card.label,
                        changeCardOnly: false,
                      });
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {paidActive ? (
            <>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-white">Add a website</h2>
              <p className="mt-1 text-sm text-blue-100/80">
                Each website has its own plan, at that plan&apos;s full price. Only one website can be on Free.
              </p>
            </div>

            {canCreateSite ? (
              /* Slot already bought — just let them create the site */
              <button
                type="button"
                disabled={busy}
                onClick={() => onCreateSiteRequest?.()}
                className="rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Create your website
              </button>
            ) : sitesUsed != null && sitesUsed >= siteSlots && siteSlots >= (billing?.maxWebsiteSlots || 10) ? (
              <p className="text-sm text-emerald-200">
                Website limit reached ({sitesUsed} of {siteSlots}).
              </p>
            ) : (
              <div className="space-y-4">
                {/* Step 1 — trigger button */}
                {!showSlotPicker ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setShowSlotPicker(true)}
                    className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-5 py-2.5 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-500/25 disabled:opacity-60"
                  >
                    + Add a website
                  </button>
                ) : (
                  /* Step 2 — inline plan picker */
                  <div className="rounded-2xl border border-white/10 bg-[#07122a]/80 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-white">Choose a plan for this website</p>
                        <p className="mt-0.5 text-xs text-blue-200/70">
                          Same plan or a different plan. Free can be used for one website only.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSlotPicker(false)}
                        className="text-xs text-blue-200/60 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        { id: "free",    name: "Free",      price: shopPackages.find((plan) => plan.id === "free")?.priceLabel || "$0",  hint: "One Free website · draft only" },
                        { id: "starter", name: "Starter",   price: shopPackages.find((plan) => plan.id === "starter")?.priceLabel || "$9/month",  hint: "Live · auto Technonaire address" },
                        { id: "custom",  name: "Custom",    price: shopPackages.find((plan) => plan.id === "custom")?.priceLabel || "$19/month", hint: "Live · chosen Technonaire address" },
                        { id: "domain",  name: "Domain",    price: shopPackages.find((plan) => plan.id === "domain")?.priceLabel || "$29/month", hint: "Live · use your own domain" },
                      ].filter((slot) => slot.id !== "free" || !hasFreeWebsite).map((slot) => {
                        const isCurrent = currentPlanId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setShowSlotPicker(false);
                              const card = billing?.cardOnFile;
                              const hasCard = Boolean(billing?.hasCardOnFile && card?.label);
                              
                              const paid = slot.id !== "free";
                              if (paid && !hasCard) {
                                onAction("buy-site-slot", slot.id, { billingInterval });
                                return;
                              }
                              setPlanChangePrompt({
                                mode: "buy-slot",
                                slotPlanId: slot.id,
                                slotName: slot.name,
                                title: `Add a ${slot.name} website?`,
                                description: paid
                                  ? `This website is billed at ${slot.price}, the full ${slot.name} price. You can add more websites on ${slot.name} or on a different plan.`
                                  : "This is your one website on Free. It stays a draft until you choose a paid plan for it.",
                                confirmLabel: paid ? `Charge ${slot.price} & add website` : "Add website",
                                requireChargeConfirm: paid,
                                chargeConfirmLabel: paid ? `I confirm charging ${slot.price} to ${card.label}` : "",
                                cardLabel: card?.label || null,
                                changeCardOnly: false,
                              });
                            }}
                            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition disabled:opacity-60 ${
                              isCurrent
                                ? "border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25"
                                : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10"
                            }`}
                          >
                            <span>
                              <span className="block font-semibold text-white">
                                {slot.name}
                                {isCurrent ? (
                                  <span className="ml-1.5 text-[10px] font-bold text-cyan-300 uppercase">
                                    same plan
                                  </span>
                                ) : null}
                              </span>
                              <span className="text-xs text-blue-200/70">{slot.hint}</span>
                            </span>
                            <span className="ml-4 shrink-0 font-bold text-cyan-200">{slot.price}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
            </>
            ) : null}

            <div className="space-y-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-white">Add-ons</h2>
                <p className="mt-1 text-sm text-blue-100/80">
                  Optional extras. Cart is not included in templates — contact us to add it.
                </p>
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                {(billing?.shopAddons || billing?.contactAddons || []).map((item) => {
                  const hasCart =
                    item.id === "cart" &&
                    (billing?.hasCartAddon ||
                      (billing?.purchasedAddonIds || []).includes("cart"));
                  return (
                    <AddonCard
                      key={item.id}
                      item={item}
                      badge={hasCart ? "Enabled" : "Add-on"}
                      current={hasCart}
                      actionLabel={hasCart ? null : "Contact us"}
                      onAction={hasCart ? undefined : () => onContactUs?.()}
                    />
                  );
                })}
                <AddonCard
                  item={{
                    name: "Any other service",
                    priceLabel: "Custom",
                    description:
                      "Need extra sites, integrations, copy, design, or something we don't list? Tell us what you need.",
                    highlights: [
                      "Custom quote",
                      "Opens support chat in the sidebar",
                      `Or email ${CONTACT_EMAIL}`,
                      "No checkout until we agree",
                    ],
                  }}
                  badge="Contact us"
                  actionLabel="Contact us"
                  onAction={() => onContactUs?.()}
                />
              </div>
            </div>
          </div>
        </>
      ) : null}

      {showBilling ? (
        <>
          {message ? <p className="text-sm text-cyan-200">{message}</p> : null}

          {paidActive ? (
            <div className="flex flex-wrap gap-2">
              {billing?.hasStripeCustomer ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction("portal")}
                  className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium hover:bg-white/5 disabled:opacity-60"
                >
                  Update card
                </button>
              ) : null}
              {!canceling ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Cancel at period end (${formatDate(billing?.currentPeriodEnd)})? You keep access until then, then return to Free.`,
                      )
                    ) {
                      onAction("cancel");
                    }
                  }}
                  className="rounded-full border border-rose-400/40 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/10 disabled:opacity-60"
                >
                  Cancel plan
                </button>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-blue-100">
              No monthly subscription yet. Choose Starter, Custom, Domain, or Pro in the Plan section.
            </p>
          )}

          <div>
            <h3 className="text-sm font-semibold tracking-wide text-cyan-200 uppercase">
              Payment history
              {paidInvoices.length ? ` (${paidInvoices.length})` : ""}
            </h3>
            {paidInvoices.length === 0 ? (
              <p className="mt-3 text-sm text-blue-100">No payments yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10">
                {paidInvoices.map((inv) => (
                  <li key={inv.id}>
                    <Link
                      href={`/invoice/${inv.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm transition hover:bg-white/5"
                    >
                      <div>
                        <p className="font-medium text-white">{inv.number}</p>
                        <p className="text-xs text-blue-200/70">
                          {formatDate(inv.createdAt)} · {inv.planName || "Package"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{formatMoney(inv.amountCents)} USD</p>
                        <p
                          className={`text-xs capitalize ${
                            inv.status === "paid" ? "text-emerald-300" : "text-amber-200"
                          }`}
                        >
                          {inv.status}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}

      <PlanChangeDialog
        open={Boolean(planChangePrompt)}
        eyebrow={
          planChangePrompt?.mode === "buy-slot" ? "Add another website" : "Plan"
        }
        title={planChangePrompt?.title || ""}
        description={planChangePrompt?.description || ""}
        confirmLabel={planChangePrompt?.confirmLabel || "Continue"}
        busy={busy}
        requireChargeConfirm={Boolean(planChangePrompt?.requireChargeConfirm)}
        chargeConfirmLabel={planChangePrompt?.chargeConfirmLabel}
        cardLabel={planChangePrompt?.cardLabel || null}
        changeCardLabel="Change card"
        onChangeCard={
          billing?.hasStripeCustomer || planChangePrompt?.changeCardOnly
            ? () => {
                setPlanChangePrompt(null);
                onAction("portal");
              }
            : undefined
        }
        onCancel={() => {
          if (!busy) setPlanChangePrompt(null);
        }}
        onConfirm={() => {
          if (planChangePrompt?.changeCardOnly) {
            setPlanChangePrompt(null);
            onAction("portal");
            return;
          }
          if (planChangePrompt?.mode === "buy-slot") {
            const slotPlanId = planChangePrompt.slotPlanId;
            setPlanChangePrompt(null);
            if (slotPlanId) onAction("buy-site-slot-onsite", slotPlanId, { billingInterval });
            return;
          }
          const planId = planChangePrompt?.planId;
          setPlanChangePrompt(null);
          if (planId) onAction("subscribe", planId, purchaseExtra);
        }}
      />

      <AddPaymentMethodDialog
        open={showAddPaymentDialog}
        title="Add payment method"
        description={
          pendingPurchase?.planName
            ? `Add a card to subscribe to ${pendingPurchase.planName} on-site.`
            : pendingPurchase?.slotName
              ? `Add a card to pay ${pendingPurchase.slotPrice} for this website.`
              : "Add a card to complete your purchase on-site without redirecting to Stripe Checkout."
        }
        busy={busy}
        onSuccess={() => {
          setShowAddPaymentDialog(false);
          // After card is added, automatically retry the purchase
          if (pendingPurchase?.action === "subscribe") {
            onAction("subscribe-onsite", pendingPurchase.planId, purchaseExtra);
          } else if (pendingPurchase?.action === "buy-site-slot") {
            onAction("buy-site-slot-onsite", pendingPurchase.slotPlanId);
          }
          setPendingPurchase(null);
        }}
        onCancel={() => {
          if (!busy) {
            setShowAddPaymentDialog(false);
            setPendingPurchase(null);
          }
        }}
        onError={(err) => {
          console.error("Payment method error:", err);
        }}
      />

      <ProContactDialog
        open={showProContactDialog}
        onClose={() => setShowProContactDialog(false)}
      />
    </div>
  );
}

