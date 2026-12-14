import { nanoid } from "nanoid";
import { query } from "./db";
import { getUserById, publicUser } from "./auth";
import { getTemplate, resolveTemplateId } from "./templates";
import {
  appBaseUrl,
  cardOnlyCheckoutParams,
  cardOnlyCheckoutRequestOptions,
  getStripe,
  isStripeConfigured,
} from "./stripe";
import {
  countLiveSitesByOwner,
  countSitesByOwner,
  createSiteVersion,
  ensureSiteSubdomain,
  getSiteById,
  isSiteLive,
  listSitesByOwner,
  ownerOwnsSite,
  setSiteLiveStatus,
  sitePublicUrl,
} from "./store-actions";

const SITE_HOST_ROOT = process.env.NEXT_PUBLIC_SITE_HOST_ROOT || "technonairebuilder.com";

export const TRIAL_DAYS = 14;
export const BILLING_PERIOD_DAYS = 30;
export const BILLING_CURRENCY = "usd";
export const GRACE_PERIOD_DAYS = 7;
export const DOMAIN_RELEASE_DAYS = 30;

/** Maximum total websites per account (1 first + up to 9 additional by default). */
export const MAX_WEBSITE_SLOTS = Number(process.env.MAX_WEBSITE_SLOTS) || 10;

/** Allowed profile sections to return to after Stripe Checkout. */
export function normalizeBillingReturnTo(value, fallback = "plan") {
  const raw = String(value || "")
    .replace(/^#/, "")
    .trim()
    .toLowerCase();
  if (["plan", "billing", "websites", "account", "security", "media"].includes(raw)) return raw;
  return fallback;
}

function profileCheckoutUrls(base, { returnTo, fallback = "plan" } = {}) {
  const from = normalizeBillingReturnTo(returnTo, fallback);
  return {
    success_url: `${base}/settings/${from === "websites" ? "website" : from}?checkout=success&session_id={CHECKOUT_SESSION_ID}&from=${from}`,
    cancel_url: `${base}/settings/${from === "websites" ? "website" : from}?checkout=cancel&from=${from}`,
    returnTo: from,
  };
}

/** Stripe moved period fields onto subscription items in recent API versions. */
function stripeSubscriptionPeriodEndSec(subscription) {
  const top = Number(subscription?.current_period_end);
  if (Number.isFinite(top) && top > 0) return top;
  const fromItem = Number(subscription?.items?.data?.[0]?.current_period_end);
  if (Number.isFinite(fromItem) && fromItem > 0) return fromItem;
  return Math.floor(Date.now() / 1000) + BILLING_PERIOD_DAYS * 24 * 60 * 60;
}

/** Templates available without an active subscription/trial. */
export const FREE_TEMPLATE_IDS = new Set([
  "bakery",
  "clinic",
  "restaurant",
  "shop",
  "services",
  "other",
]);

/**
 * USD packages. Paid via Stripe Checkout when configured.
 * Free is the default plan — 1 website, all templates, switch anytime.
 * Each website is its own plan at the full plan price. Another website can use the same plan or a different one.
 */
/** @deprecated Use MAX_WEBSITE_SLOTS instead */
export const MAX_SITE_SLOTS = MAX_WEBSITE_SLOTS;

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceCents: 0,
    priceLabel: "$0",
    additionalPriceCents: 500,
    additionalPriceLabel: "$5/month",
    description:
      "1 website · all templates · switch anytime. Add more websites on Free or on a paid plan.",
    features: {
      live: false,
      hosting: false,
      domain: false,
      pwa: false,
      technonaireAddress: null,
      premiumTemplates: true,
      templateSwitch: true,
      imageLimit: 5,
    },
    highlights: [
      "1 website included",
      "5 images",
      "All templates · switch anytime",
      "Add more websites on any plan",
      "Draft only · no card needed",
    ],
  },
  starter: {
    id: "starter",
    name: "Starter",
    priceCents: 900,
    priceLabel: "$9/month",
    additionalPriceCents: 700,
    additionalPriceLabel: "$7/month",
    description:
      `Publish on a random Technonaire address (*.${SITE_HOST_ROOT}). Hosting, SSL, templates, editor, publishing, and version history.`,
    features: {
      live: true,
      hosting: true,
      domain: false,
      pwa: false,
      technonaireAddress: "random",
      premiumTemplates: true,
      templateSwitch: true,
      versionHistory: true,
      imageLimit: 10,
    },
    highlights: [
      `random.${SITE_HOST_ROOT}`,
      "10 images",
      "Hosting + SSL",
      "Templates, editor, publishing",
      "Version history (5)",
      "$9 per website",
    ],
  },
  custom: {
    id: "custom",
    name: "Custom",
    priceCents: 1900,
    priceLabel: "$19/month",
    additionalPriceCents: 1500,
    additionalPriceLabel: "$15/month",
    description:
      "Publish on a Technonaire address you choose. Each website is billed at this plan's price.",
    features: {
      live: true,
      hosting: true,
      domain: false,
      pwa: false,
      technonaireAddress: "chosen",
      premiumTemplates: true,
      templateSwitch: true,
      versionHistory: true,
      imageLimit: 15,
    },
    highlights: [
      "Everything in Starter",
      "15 images",
      "Customer-selected Technonaire address",
      "$19 per website",
      "Switch templates anytime",
    ],
  },
  domain: {
    id: "domain",
    name: "Domain",
    priceCents: 2900,
    priceLabel: "$29/month",
    additionalPriceCents: 2400,
    additionalPriceLabel: "$24/month",
    description:
      "Live site + hosting on your own domain. Each website is billed at this plan's price.",
    features: {
      live: true,
      hosting: true,
      domain: true,
      pwa: false,
      technonaireAddress: "chosen",
      premiumTemplates: true,
      templateSwitch: true,
      versionHistory: true,
      imageLimit: 20,
    },
    highlights: [
      "Everything in Custom",
      "20 images",
      "Your own domain",
      "$29 per website",
      "Self-serve DNS guide",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro + PWA",
    priceCents: null, // Not sold via Stripe - contact only
    priceLabel: "Contact us",
    additionalPriceCents: null,
    additionalPriceLabel: "Contact us",
    description:
      "Custom domain plus installable PWA. Contact us to discuss your needs.",
    features: {
      live: true,
      hosting: true,
      domain: true,
      pwa: true,
      technonaireAddress: "chosen",
      premiumTemplates: true,
      templateSwitch: true,
      versionHistory: true,
      imageLimit: 25,
    },
    highlights: [
      "Everything in Domain",
      "25 images",
      "Installable PWA",
      "Priority support",
      "Contact us for pricing",
    ],
    contactOnly: true, // Flag to indicate this plan requires contact
  },
};

export const DEFAULT_PLAN_ID = "free";
export const TRIAL_PLAN_ID = "starter";

/** Higher number = higher tier (for upgrade / downgrade UI). */
export const PLAN_RANK = {
  free: 0,
  starter: 1,
  custom: 2,
  /** @deprecated Alias of custom — kept for existing subscribers / Stripe metadata */
  live: 2,
  domain: 3,
  pro: 4,
};

/** Map legacy plan ids to current catalog ids. */
export function normalizePlanId(planId) {
  const id = String(planId || "").toLowerCase().trim();
  if (id === "live") return "custom";
  return id;
}

/** Check if a plan can be purchased via Stripe */
export function isPlanPurchasable(planId) {
  const id = normalizePlanId(planId);
  const plan = PLANS[id];
  if (!plan) return false;
  if (plan.contactOnly) return false;
  return plan.priceCents != null;
}

export function planRank(planId) {
  return PLAN_RANK[normalizePlanId(planId)] || 0;
}

export function listPlans() {
  return Object.values(PLANS).map((p) => ({
    id: p.id,
    name: p.name,
    priceCents: p.priceCents,
    priceLabel: p.priceLabel,
    additionalPriceCents: p.additionalPriceCents,
    additionalPriceLabel: p.additionalPriceLabel,
    description: p.description,
    features: p.features,
    highlights: p.highlights,
    rank: PLAN_RANK[p.id] || 0,
  }));
}

export function getPlan(planId) {
  const id = normalizePlanId(planId);
  return PLANS[id] || PLANS[DEFAULT_PLAN_ID];
}

/** Add-ons: legacy only. Extra websites are billed monthly via plan quantity (Stripe). */
export const ADDONS = {
  site_plus_1: {
    id: "site_plus_1",
    name: "Website",
    priceCents: 700,
    priceLabel: "Plan price",
    billingType: "monthly",
    category: "slot",
    siteSlots: 1,
    description: "Another website on the plan you choose, billed at that plan's full price.",
    highlights: [
      "Same plan or a different plan",
      "Billed at the full plan price",
      "Name the website after payment",
    ],
  },
  // Kept for old invoices; not offered for new purchases.
  service_live: {
    id: "service_live",
    name: "Make live",
    priceCents: 9900,
    priceLabel: "$99 once",
    billingType: "one_time",
    category: "service",
    siteSlots: 0,
    description: "Legacy add-on. Publishing is included in paid plans.",
    highlights: ["Legacy"],
  },
  service_domain: {
    id: "service_domain",
    name: "Domain setup",
    priceCents: 7900,
    priceLabel: "$79 once",
    billingType: "one_time",
    category: "service",
    siteSlots: 0,
    description:
      "Legacy add-on. Phase 1 uses self-serve DNS on the Domain plan — not done-for-you setup.",
    highlights: ["Legacy"],
  },
  service_pwa: {
    id: "service_pwa",
    name: "PWA setup",
    priceCents: 9900,
    priceLabel: "$99 once",
    billingType: "one_time",
    category: "service",
    siteSlots: 0,
    description:
      "Legacy add-on. Phase 1 Pro + PWA will generate the PWA automatically.",
    highlights: ["Legacy"],
  },
  // Kept for old invoices; not offered for new purchases.
  site_plus_2: {
    id: "site_plus_2",
    name: "+2 Websites",
    priceCents: 8900,
    priceLabel: "$89 once",
    billingType: "one_time",
    category: "slot",
    siteSlots: 2,
    description: "Legacy add-on. New purchases are limited to one extra website.",
    highlights: ["Legacy"],
  },
  media_pack_25: {
    id: "media_pack_25",
    name: "25 more images",
    priceCents: 500,
    priceLabel: "$5 once",
    billingType: "one_time",
    category: "media",
    siteSlots: 0,
    imageSlots: 25,
    description: "Add 25 images to your library. They stay on your account.",
    highlights: ["25 more images", "Kept on your account", "Shown in Media"],
  },
  cart: {
    id: "cart",
    name: "Cart & checkout",
    priceCents: 4900,
    priceLabel: "Custom quote",
    billingType: "one_time",
    category: "service",
    siteSlots: 0,
    description:
      "Add cart and order buttons to your menu or shop pages. Contact us to enable — we quote and set it up for your business.",
    highlights: [
      "Cart buttons on menu / shop pages",
      "Works on all your websites",
      "Custom quote via chat or email",
      "Full checkout setup by Technonaire",
    ],
  },
};

/** Stripe Checkout add-ons. Cart stays contact-us only. */
const PUBLIC_ADDON_IDS = ["media_pack_25"];

function serializeAddon(a) {
  return {
    id: a.id,
    name: a.name,
    priceCents: a.priceCents,
    priceLabel: a.priceLabel,
    billingType: a.billingType,
    category: a.category || "service",
    siteSlots: a.siteSlots || 0,
    imageSlots: a.imageSlots || 0,
    description: a.description,
    highlights: a.highlights,
    kind: "addon",
  };
}

export function listAddons() {
  return PUBLIC_ADDON_IDS.map((id) => serializeAddon(ADDONS[id]));
}

/** Contact-us add-ons shown on Plan (not Stripe self-serve). */
export function listContactAddons() {
  return [
    {
      ...serializeAddon(ADDONS.cart),
      contactOnly: true,
    },
  ];
}

export function getAddon(addonId) {
  const id = String(addonId || "").toLowerCase().trim();
  return ADDONS[id] || null;
}

export function listShopPackages() {
  return [
    {
      id: "free",
      kind: "plan",
      billingType: "included",
      name: "Free",
      priceCents: 0,
      priceLabel: "$0",
      additionalPriceLabel: "—",
      description:
        "Default package. 1 website, all templates, switch anytime. No live hosting.",
      highlights: [
        "Included by default",
        "1 website · all templates",
        "Switch templates anytime",
      ],
    },
    {
      id: "starter",
      kind: "plan",
      billingType: "monthly",
      name: PLANS.starter.name,
      priceCents: PLANS.starter.priceCents,
      priceLabel: PLANS.starter.priceLabel,
      additionalPriceCents: PLANS.starter.additionalPriceCents,
      additionalPriceLabel: PLANS.starter.additionalPriceLabel,
      description: PLANS.starter.description,
      highlights: PLANS.starter.highlights,
    },
    {
      id: "custom",
      kind: "plan",
      billingType: "monthly",
      name: PLANS.custom.name,
      priceCents: PLANS.custom.priceCents,
      priceLabel: PLANS.custom.priceLabel,
      additionalPriceCents: PLANS.custom.additionalPriceCents,
      additionalPriceLabel: PLANS.custom.additionalPriceLabel,
      description: PLANS.custom.description,
      highlights: PLANS.custom.highlights,
    },
    {
      id: "domain",
      kind: "plan",
      billingType: "monthly",
      name: PLANS.domain.name,
      priceCents: PLANS.domain.priceCents,
      priceLabel: PLANS.domain.priceLabel,
      additionalPriceCents: PLANS.domain.additionalPriceCents,
      additionalPriceLabel: PLANS.domain.additionalPriceLabel,
      description: PLANS.domain.description,
      highlights: PLANS.domain.highlights,
    },
    {
      id: "pro",
      kind: "plan",
      billingType: "monthly",
      name: PLANS.pro.name,
      priceCents: PLANS.pro.priceCents,
      priceLabel: PLANS.pro.priceLabel,
      additionalPriceCents: PLANS.pro.additionalPriceCents,
      additionalPriceLabel: PLANS.pro.additionalPriceLabel,
      description: PLANS.pro.description,
      highlights: PLANS.pro.highlights,
    },
  ];
}

/** One-time / contact add-ons shown under Plan. */
export function listShopAddons() {
  return listContactAddons();
}

export function isPremiumTemplate(templateId) {
  const id = resolveTemplateId(templateId);
  const t = getTemplate(id);
  if (typeof t.premium === "boolean") return t.premium;
  return !FREE_TEMPLATE_IDS.has(id);
}

function stillInWindow(dateValue) {
  if (!dateValue) return false;
  const ends = new Date(dateValue).getTime();
  return Number.isFinite(ends) && ends > Date.now();
}

export function isSubscriptionActive(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  const status = String(user.subscriptionStatus || "none").toLowerCase();
  if (status === "active") return stillInWindow(user.currentPeriodEnd) || !user.currentPeriodEnd;
  if (status === "canceled") return stillInWindow(user.currentPeriodEnd);
  return false;
}

export function resolveActivePlan(user) {
  if (!user) return getPlan("free");
  if (user.role === "admin") return getPlan("pro");
  if (!isSubscriptionActive(user)) return getPlan("free");
  return getPlan(user.planId || DEFAULT_PLAN_ID);
}

export function planFeatures(user) {
  const plan = resolveActivePlan(user);
  return {
    live: false,
    hosting: false,
    domain: false,
    pwa: false,
    technonaireAddress: null,
    premiumTemplates: true,
    templateSwitch: true,
    ...(plan?.features || {}),
  };
}

function oldestSiteId(sites) {
  return [...(sites || [])].sort((a, b) => {
    const diff = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    if (diff) return diff;
    return Number(a.id) - Number(b.id);
  })[0]?.id;
}

/** The plan a website is actually on. The oldest site with no plan of its own follows the account plan. */
export function siteUsesFreePlan(site, user, sites) {
  const raw = String(site?.planId || "free").toLowerCase();
  const sitePlanId = raw === "live" ? "custom" : raw;
  const oldestId = oldestSiteId(sites);
  const inheritsAccount =
    (!sitePlanId || sitePlanId === "free") && oldestId != null && Number(oldestId) === Number(site?.id);
  if (inheritsAccount) {
    if (!isSubscriptionActive(user)) return true;
    return normalizePlanId(user?.planId || "free") === "free";
  }
  return !sitePlanId || sitePlanId === "free";
}

export async function ownerHasFreeWebsite(userId) {
  const user = await getUserById(userId);
  if (!user) return false;
  const sites = await listSitesByOwner(userId);
  return sites.some((site) => siteUsesFreePlan(site, user, sites));
}

/** Get plan features for a specific site (per-site capabilities). */
export function sitePlanFeatures(site, user, sites = null) {
  if (!site) return planFeatures(user);

  const raw = String(site.planId || "free").toLowerCase();
  const sitePlanId = raw === "live" ? "custom" : raw;
  const oldestId = sites ? oldestSiteId(sites) : null;
  const inheritsAccount =
    (!sitePlanId || sitePlanId === "free") && (oldestId == null || Number(oldestId) === Number(site.id));
  if (inheritsAccount) return planFeatures(user);
  if (!sitePlanId || sitePlanId === "free") {
    return {
      live: false,
      hosting: false,
      domain: false,
      pwa: false,
      technonaireAddress: null,
      premiumTemplates: true,
      templateSwitch: true,
    };
  }
  
  // Check if user's subscription is active
  if (!isSubscriptionActive(user)) {
    return {
      live: false,
      hosting: false,
      domain: false,
      pwa: false,
      technonaireAddress: null,
      premiumTemplates: true,
      templateSwitch: true,
    };
  }
  
  // Return features for the site's specific plan
  const plan = getPlan(sitePlanId);
  return {
    live: false,
    hosting: false,
    domain: false,
    pwa: false,
    technonaireAddress: null,
    premiumTemplates: true,
    templateSwitch: true,
    ...(plan?.features || {}),
  };
}

/** Free and paid: all templates allowed. Site count is limited by site_slots. */
export function canUseTemplate(user, templateId) {
  if (user?.role === "admin") return true;
  const features = planFeatures(user);
  if (features.premiumTemplates) return true;
  if (!isPremiumTemplate(templateId)) return true;
  return false;
}

export function canChangeTemplate(user, currentTemplateId, nextTemplateId) {
  if (user?.role === "admin") return true;
  const next = resolveTemplateId(nextTemplateId);
  if (!canUseTemplate(user, next)) return false;
  // Free may switch templates on the one website; multi-site needs purchased slots
  if (planFeatures(user).templateSwitch) return true;
  const current = resolveTemplateId(currentTemplateId);
  if (!current || current === next) return true;
  return false;
}

export function billingPublicFields(user, { sitesUsed, liveSites, purchasedAddonIds, cardOnFile } = {}) {
  if (!user) return null;
  const active = isSubscriptionActive(user);
  const status = user.subscriptionStatus || "none";
  const plan = resolveActivePlan(user);
  const stripe = isStripeConfigured();
  const features = planFeatures(user);
  const siteSlots = Math.min(MAX_WEBSITE_SLOTS, Math.max(1, Number(user.siteSlots) || 1));
  const used = Number.isFinite(sitesUsed) ? Number(sitesUsed) : null;
  const live =
    Number.isFinite(liveSites) ? Math.max(0, Number(liveSites) || 0) : null;
  const unitCents = plan.id === "free" ? 0 : plan.priceCents;
  const estimatedMonthlyCents =
    active && unitCents > 0
      ? unitCents * Math.max(1, live == null ? 1 : live || 1)
      : 0;
  const bought = Array.isArray(purchasedAddonIds)
    ? purchasedAddonIds.map((id) => String(id))
    : [];
  return {
    currency: BILLING_CURRENCY,
    plans: listPlans(),
    paidPlans: listPlans().filter((p) => p.id !== "free"),
    addons: listAddons(),
    shopPackages: listShopPackages(),
    shopAddons: listShopAddons(),
    contactAddons: listContactAddons(),
    purchasedAddonIds: bought,
    hasCartAddon: bought.includes("cart"),
    planId: plan.id,
    planName: plan.name,
    priceLabel: plan.priceLabel,
    priceCents: plan.priceCents,
    additionalPriceLabel: plan.additionalPriceLabel,
    additionalPriceCents: plan.additionalPriceCents,
    trialDays: TRIAL_DAYS,
    trialPlanId: TRIAL_PLAN_ID,
    subscriptionStatus: status,
    subscriptionActive: active,
    isFreePlan: plan.id === "free",
    trialEndsAt: user.trialEndsAt || null,
    currentPeriodEnd: user.currentPeriodEnd || null,
    trialUsed: Boolean(user.trialUsed),
    features,
    siteSlots,
    sitesUsed: used,
    liveSites: live,
    liveUnitPriceCents: unitCents,
    estimatedMonthlyCents,
    canCreateSite: used == null ? null : used < siteSlots,
    canBuyAddon: siteSlots < MAX_WEBSITE_SLOTS,
    maxWebsiteSlots: MAX_WEBSITE_SLOTS,
    maxSiteSlots: MAX_WEBSITE_SLOTS,
    canGoLive: Boolean(features.live) && (user.role === "owner" || user.role === "admin"),
    canStartTrial: false,
    canSubscribe: user.role === "owner",
    canAccessPremiumTemplates: Boolean(features.premiumTemplates) || user.role === "admin",
    canSwitchTemplates: Boolean(features.templateSwitch) || user.role === "admin",
    stripeEnabled: stripe,
    hasStripeCustomer: Boolean(user.stripeCustomerId),
    hasCardOnFile: Boolean(cardOnFile),
    cardOnFile: cardOnFile || null,
    paymentMethodsNote: stripe
      ? "Pay securely with Stripe (card). Use test card 4242 4242 4242 4242 in sandbox."
      : "Add STRIPE_SECRET_KEY to enable Stripe Checkout.",
    provider: stripe ? "stripe" : "manual",
  };
}

/** Last4 / brand for the customer’s default card (null if none). */
export async function fetchCardOnFile(user) {
  if (!isStripeConfigured() || !user?.stripeCustomerId) return null;
  try {
    const stripe = getStripe();
    const customerId = String(user.stripeCustomerId);
    const customer = await stripe.customers.retrieve(customerId);
    if (!customer || customer.deleted) return null;

    let pmId = customer.invoice_settings?.default_payment_method;
    pmId = typeof pmId === "string" ? pmId : pmId?.id || null;

    if (!pmId && user.stripeSubscriptionId) {
      try {
        const sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
        const subPm = sub?.default_payment_method;
        pmId = typeof subPm === "string" ? subPm : subPm?.id || null;
      } catch {
        // ignore
      }
    }

    if (!pmId) {
      const cards = await stripe.paymentMethods.list({
        customer: customerId,
        type: "card",
        limit: 1,
      });
      pmId = cards.data[0]?.id || null;
      if (!pmId) return null;
    }

    const pm =
      typeof pmId === "string"
        ? await stripe.paymentMethods.retrieve(pmId)
        : pmId;
    const card = pm?.card;
    if (!card?.last4) return null;
    return {
      brand: String(card.brand || "card"),
      last4: String(card.last4),
      expMonth: card.exp_month || null,
      expYear: card.exp_year || null,
      label: `${String(card.brand || "Card").replace(/^./, (c) => c.toUpperCase())} •••• ${card.last4}`,
    };
  } catch {
    return null;
  }
}

function websitePlanId(site, user, sites) {
  const raw = String(site?.planId || "free").toLowerCase();
  const sitePlanId = raw === "live" ? "custom" : raw;
  const oldestId = oldestSiteId(sites);
  const inheritsAccount =
    (!sitePlanId || sitePlanId === "free") && oldestId != null && Number(oldestId) === Number(site?.id);
  if (inheritsAccount) return normalizePlanId(user?.planId || "free");
  return normalizePlanId(sitePlanId || "free");
}

/** Stripe subscription quantity follows live websites, and never drops a website already billed monthly. */
export async function syncStripeLiveQuantity(userId) {
  if (!isStripeConfigured()) return null;
  const user = await getUserById(userId);
  if (!user?.stripeSubscriptionId) return null;
  if (!isSubscriptionActive(user)) return null;

  const stripe = getStripe();
  const sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
  const items = sub.items?.data || [];
  if (!items.length) return null;

  const sites = await listSitesByOwner(userId);
  const liveCount = sites.filter((site) => isSiteLive(site)).length;
  const managed = items.some((item) => item.metadata?.paidQuantity || item.metadata?.planId);

  if (!managed) {
    const quantity = Math.max(1, liveCount);
    const itemId = items[0].id;
    await stripe.subscriptions.update(user.stripeSubscriptionId, {
      items: [{ id: itemId, quantity }],
      proration_behavior: "create_prorations",
      metadata: {
        ...(sub.metadata || {}),
        userId: String(user.id),
        planId: user.planId || DEFAULT_PLAN_ID,
        liveQuantity: String(quantity),
      },
    });
    return { quantity, liveCount };
  }

  const liveByPlan = {};
  for (const site of sites) {
    if (!isSiteLive(site)) continue;
    const planId = websitePlanId(site, user, sites);
    liveByPlan[planId] = (liveByPlan[planId] || 0) + 1;
  }

  const itemUpdates = items.map((item) => {
    const planId = item.metadata?.planId || normalizePlanId(user.planId || DEFAULT_PLAN_ID);
    const paid = Math.max(0, Number(item.metadata?.paidQuantity || 0));
    const quantity = Math.max(paid, liveByPlan[planId] || 0, 1);
    return {
      id: item.id,
      quantity,
      metadata: {
        ...(item.metadata || {}),
        planId,
        paidQuantity: String(Math.max(paid, quantity)),
      },
    };
  });

  await stripe.subscriptions.update(user.stripeSubscriptionId, {
    items: itemUpdates,
    proration_behavior: "create_prorations",
    metadata: {
      ...(sub.metadata || {}),
      userId: String(user.id),
      planId: user.planId || DEFAULT_PLAN_ID,
      liveQuantity: String(liveCount),
    },
  });

  return { quantity: itemUpdates.reduce((sum, item) => sum + item.quantity, 0), liveCount };
}

/**
 * Mark a site live or draft. Requires a paid Starter / Custom / Domain / Pro plan.
 * Assigns a random subdomain on first go-live when plan uses random address.
 * Syncs Stripe quantity to match live site count.
 */
export async function setOwnerSiteLive(userId, siteId, live) {
  const user = await getUserById(userId);
  if (!user || user.role !== "owner") throw new Error("Only owners can change live status");

  let site = await getSiteById(siteId);
  if (!site || !ownerOwnsSite(user, site)) throw new Error("Site not found");

  const ownedSites = await listSitesByOwner(userId);
  const features = sitePlanFeatures(site, user, ownedSites);
  if (live) {
    if (!features.live) {
      throw new Error(
        "Choose Starter, Custom, Domain, or Pro for this website before it can go live.",
      );
    }
    const slots = Math.min(MAX_WEBSITE_SLOTS, Math.max(1, Number(user.siteSlots) || 1));
    const currentlyLive = await countLiveSitesByOwner(userId);
    if (!isSiteLive(site) && currentlyLive >= slots) {
      throw new Error(
        `You can only have ${slots} live website${slots === 1 ? "" : "s"}. Add a website on a plan to increase your limit.`,
      );
    }

    // Domain plan: require verified custom domain OR Technonaire subdomain
    if (features.domain && site.customDomain) {
      if (site.domainStatus !== "verified") {
        throw new Error(
          "Your custom domain must be verified before publishing. Complete DNS setup in your website settings.",
        );
      }
      // Domain is verified, no need for subdomain
    } else if (features.technonaireAddress === "random" || features.technonaireAddress === "chosen") {
      // Starter/Custom plan: ensure subdomain exists
      site = await ensureSiteSubdomain(site.id);
    }

    try {
      await createSiteVersion(site.id, {
        label: "Published",
        createdBy: userId,
      });
    } catch (err) {
      console.warn("Could not snapshot site version on go-live:", err.message);
    }
  }

  const updated = await setSiteLiveStatus(site.id, Boolean(live));
  let stripeSync = null;
  try {
    stripeSync = await syncStripeLiveQuantity(userId);
  } catch (err) {
    console.warn("Could not sync Stripe live quantity:", err.message);
  }

  const fresh = publicUser(await getUserById(userId));
  const liveSites = await countLiveSitesByOwner(userId);
  const sitesUsed = await countSitesByOwner(userId);
  const billing = billingPublicFields(fresh, { sitesUsed, liveSites });
  const liveUrl = sitePublicUrl(updated);
  return {
    site: updated,
    liveUrl,
    user: fresh,
    billing,
    stripeSync,
    message: live
      ? `Website is live${liveUrl ? ` at ${liveUrl}` : ""}.`
      : "Website taken offline (draft).",
  };
}

export async function updateUserBilling(
  userId,
  {
    subscriptionStatus,
    trialEndsAt,
    currentPeriodEnd,
    trialUsed,
    planId,
    stripeCustomerId,
    stripeSubscriptionId,
    clearTrialEnds = false,
    clearPeriodEnd = false,
    clearStripeSubscription = false,
  } = {},
) {
  const id = Number(userId);
  if (!Number.isFinite(id)) throw new Error("User not found");

  const { rows: existingRows } = await query(`SELECT * FROM users WHERE id = $1`, [id]);
  if (!existingRows[0]) throw new Error("User not found");

  const status = subscriptionStatus ?? existingRows[0].subscription_status ?? "none";
  const plan = getPlan(planId ?? existingRows[0].plan_id ?? DEFAULT_PLAN_ID);
  const paymentStatus =
    status === "active" || status === "trialing"
      ? "paid"
      : status === "canceled" || status === "none"
        ? "unpaid"
        : existingRows[0].payment_status;

  await query(
    `UPDATE users SET
       subscription_status = $2,
       trial_ends_at = CASE WHEN $6 THEN NULL ELSE COALESCE($3, trial_ends_at) END,
       current_period_end = CASE WHEN $7 THEN NULL ELSE COALESCE($4, current_period_end) END,
       trial_used = COALESCE($5, trial_used),
       plan_id = $8,
       payment_status = $9,
       payment_plan = $10,
       payment_amount = $11,
       payment_updated_at = now(),
       stripe_customer_id = COALESCE($12, stripe_customer_id),
       stripe_subscription_id = CASE
         WHEN $14 THEN NULL
         ELSE COALESCE($13, stripe_subscription_id)
       END
     WHERE id = $1`,
    [
      id,
      status,
      trialEndsAt ?? null,
      currentPeriodEnd ?? null,
      typeof trialUsed === "boolean" ? trialUsed : null,
      clearTrialEnds,
      clearPeriodEnd,
      plan.id,
      paymentStatus,
      plan.name,
      plan.priceLabel,
      stripeCustomerId ?? null,
      stripeSubscriptionId ?? null,
      clearStripeSubscription,
    ],
  );

  return publicUser(await getUserById(id));
}

export async function startTrial() {
  throw new Error("Free trial is not available. Subscribe to Starter, Custom, Domain, or Pro to go live.");
}

/**
 * Handle payment failure - start grace period
 */
export async function startGracePeriod(userId) {
  const id = Number(userId);
  if (!Number.isFinite(id)) throw new Error("User not found");
  
  const gracePeriodEnd = new Date(Date.now() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  
  await query(
    `UPDATE users 
     SET payment_failed_at = COALESCE(payment_failed_at, now()),
         grace_period_ends_at = $2,
         subscription_status = 'past_due'
     WHERE id = $1`,
    [id, gracePeriodEnd.toISOString()]
  );
  
  return getUserById(id);
}

/**
 * Clear grace period - payment succeeded
 */
export async function clearGracePeriod(userId) {
  const id = Number(userId);
  if (!Number.isFinite(id)) throw new Error("User not found");
  
  await query(
    `UPDATE users 
     SET payment_failed_at = NULL,
         grace_period_ends_at = NULL
     WHERE id = $1`,
    [id]
  );
  
  return getUserById(id);
}

/**
 * Unpublish all sites for a user (grace period expired)
 */
export async function unpublishUserSites(userId, reason = "payment_failed") {
  const id = Number(userId);
  if (!Number.isFinite(id)) throw new Error("User not found");
  
  await query(
    `UPDATE sites 
     SET status = 'draft',
         unpublished_at = now(),
         unpublish_reason = $2
     WHERE owner_id = $1 AND status = 'published'`,
    [id, reason]
  );
}

/**
 * Check and enforce grace periods for all users
 * Run this periodically (cron job or background task)
 */
export async function enforceGracePeriods() {
  const { rows } = await query(
    `SELECT id, email, name, grace_period_ends_at, payment_failed_at
     FROM users
     WHERE grace_period_ends_at IS NOT NULL
       AND grace_period_ends_at < now()
       AND subscription_status = 'past_due'`
  );
  
  const results = [];
  for (const user of rows) {
    try {
      await unpublishUserSites(user.id, "grace_period_expired");
      await query(
        `UPDATE users 
         SET subscription_status = 'unpaid'
         WHERE id = $1`,
        [user.id]
      );
      results.push({ userId: user.id, email: user.email, unpublished: true });
    } catch (error) {
      results.push({ userId: user.id, email: user.email, error: error.message });
    }
  }
  
  return results;
}

/**
 * Release custom subdomains and domains after 30 days unpaid
 */
export async function releaseStaleDomains() {
  const releaseDate = new Date(Date.now() - DOMAIN_RELEASE_DAYS * 24 * 60 * 60 * 1000);
  
  const { rows } = await query(
    `SELECT s.id, s.subdomain, s.custom_domain, s.owner_id
     FROM sites s
     JOIN users u ON s.owner_id = u.id
     WHERE s.unpublished_at < $1
       AND (s.subdomain IS NOT NULL OR s.custom_domain IS NOT NULL)
       AND u.subscription_status IN ('unpaid', 'canceled')`,
    [releaseDate.toISOString()]
  );
  
  const results = [];
  for (const site of rows) {
    try {
      // Clear subdomain and custom domain
      await query(
        `UPDATE sites 
         SET subdomain = NULL,
             custom_domain = NULL,
             domain_status = 'none',
             cf_hostname_id = NULL,
             cf_hostname_status = NULL,
             cf_ssl_status = NULL,
             cf_validation_records = NULL,
             cf_metadata = NULL
         WHERE id = $1`,
        [site.id]
      );
      
      results.push({ 
        siteId: site.id, 
        subdomain: site.subdomain, 
        customDomain: site.custom_domain,
        released: true 
      });
    } catch (error) {
      results.push({ 
        siteId: site.id, 
        error: error.message 
      });
    }
  }
  
  return results;
}

export async function createInvoice(
  userId,
  { planId = DEFAULT_PLAN_ID, addonId = null, amountCents, note = "", stripeSessionId = null, slotPlanId = null, currency = null } = {},
) {
  const id = Number(userId);
  const addon = addonId ? getAddon(addonId) : null;
  const plan = getPlan(planId);
  const number = `INV-${new Date().getFullYear()}-${nanoid(8).toUpperCase()}`;
  const due = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const cents = Number.isFinite(amountCents)
    ? amountCents
    : addon
      ? addon.priceCents
      : plan.priceCents;
  const { rows } = await query(
    `INSERT INTO invoices (user_id, number, amount_cents, currency, status, due_at, note, plan_id, stripe_session_id, addon_id, slot_plan_id)
     VALUES ($1, $2, $3, $4, 'open', $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      id,
      number,
      cents,
      currency || BILLING_CURRENCY,
      due.toISOString(),
      note ||
        (addon
          ? `${addon.name} (${addon.priceLabel}) — Stripe one-time. Invoice ${number}.`
          : `${plan.name} (${plan.priceLabel}) — Stripe Checkout. Invoice ${number}.`),
      addon ? "free" : plan.id,
      stripeSessionId,
      addon?.id || null,
      slotPlanId || null,
    ],
  );
  return mapInvoice(rows[0]);
}

export async function incrementSiteSlots(userId, slots) {
  const add = Math.max(0, Number(slots) || 0);
  if (!add) return publicUser(await getUserById(userId));
  await query(
    `UPDATE users SET site_slots = LEAST($3, GREATEST(1, COALESCE(site_slots, 1) + $2)), payment_updated_at = now()
     WHERE id = $1`,
    [Number(userId), add, MAX_WEBSITE_SLOTS],
  );
  return publicUser(await getUserById(userId));
}

export async function incrementExtraImages(userId, count) {
  const add = Math.max(0, Number(count) || 0);
  if (!add) return publicUser(await getUserById(userId));
  await query(
    `UPDATE users SET extra_images = COALESCE(extra_images, 0) + $2, payment_updated_at = now()
     WHERE id = $1`,
    [Number(userId), add],
  );
  return publicUser(await getUserById(userId));
}

export async function grantAddonPurchase(invoiceId) {
  const { rows } = await query(
    `UPDATE invoices
     SET status = 'paid', paid_at = now(), updated_at = now()
     WHERE id = $1 AND status <> 'paid'
     RETURNING *`,
    [Number(invoiceId)],
  );
  if (!rows[0]) {
    const existing = await getInvoiceById(invoiceId);
    if (!existing) throw new Error("Invoice not found");
    return { invoice: existing, user: publicUser(await getUserById(existing.userId)) };
  }
  const invoice = mapInvoice(rows[0]);
  const addon = getAddon(invoice.addonId);
  if (addon?.siteSlots) {
    await incrementSiteSlots(invoice.userId, 1);
  }
  if (addon?.imageSlots) {
    await incrementExtraImages(invoice.userId, addon.imageSlots);
  }
  return { invoice, user: publicUser(await getUserById(invoice.userId)) };
}

export async function listPaidAddonIds(userId) {
  const { rows } = await query(
    `SELECT DISTINCT addon_id FROM invoices
     WHERE user_id = $1 AND status = 'paid' AND addon_id IS NOT NULL AND addon_id <> ''`,
    [Number(userId)],
  );
  return rows.map((r) => String(r.addon_id));
}

export {
  CART_ADDON_ID,
  ownerHasCartAddon,
  applyCartAddonToContent,
} from "./cart-addon";

export async function listInvoicesForUser(userId) {
  const { rows } = await query(
    `SELECT * FROM invoices WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
    [Number(userId)],
  );
  return rows.map(mapInvoice);
}

/** Drop leftover unpaid Checkout invoices so they don't look like a real bill. */
export async function voidOpenCheckoutInvoices(userId, exceptInvoiceId = null) {
  const id = Number(userId);
  if (!Number.isFinite(id)) return 0;
  const params = exceptInvoiceId != null ? [id, Number(exceptInvoiceId)] : [id];
  const { rowCount } = await query(
    exceptInvoiceId != null
      ? `UPDATE invoices
         SET status = 'void', note = CASE
           WHEN note LIKE '%voided%' THEN note
           ELSE TRIM(note || ' (voided — leftover unpaid checkout)')
         END, updated_at = now()
         WHERE user_id = $1 AND status = 'open' AND id <> $2`
      : `UPDATE invoices
         SET status = 'void', note = CASE
           WHEN note LIKE '%voided%' THEN note
           ELSE TRIM(note || ' (voided — leftover unpaid checkout)')
         END, updated_at = now()
         WHERE user_id = $1 AND status = 'open'`,
    params,
  );
  return rowCount || 0;
}

export async function getInvoiceById(invoiceId) {
  const { rows } = await query(`SELECT * FROM invoices WHERE id = $1 LIMIT 1`, [
    Number(invoiceId),
  ]);
  return mapInvoice(rows[0]);
}

export async function getInvoiceByStripeSession(sessionId) {
  const { rows } = await query(
    `SELECT * FROM invoices WHERE stripe_session_id = $1 LIMIT 1`,
    [String(sessionId || "")],
  );
  return mapInvoice(rows[0]);
}

export async function markInvoicePaid(invoiceId, { adminUserId, planId } = {}) {
  const { rows: check } = await query(`SELECT * FROM invoices WHERE id = $1`, [Number(invoiceId)]);
  if (!check[0]) throw new Error("Invoice not found");
  if (check[0].addon_id) {
    const result = await grantAddonPurchase(invoiceId);
    return { invoice: result.invoice, activatedBy: adminUserId || null, kind: "addon" };
  }

  const { rows } = await query(
    `UPDATE invoices
     SET status = 'paid', paid_at = now(), updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [Number(invoiceId)],
  );
  if (!rows[0]) throw new Error("Invoice not found");
  const invoice = mapInvoice(rows[0]);
  const plan = getPlan(planId || invoice.planId || DEFAULT_PLAN_ID);

  const periodEnd = new Date(Date.now() + BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  await updateUserBilling(invoice.userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd.toISOString(),
    clearTrialEnds: true,
    planId: plan.id,
    trialUsed: true,
  });

  return { invoice, activatedBy: adminUserId || null, kind: "subscription" };
}

/** Owner picks a USD package: open invoice + activate (manual offline payment). */
export async function subscribeManual(userId, planId = DEFAULT_PLAN_ID) {
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can subscribe");

  const plan = getPlan(planId);
  
  // Block Pro plan from being purchased via Stripe
  if (!isPlanPurchasable(planId)) {
    throw new Error(`${plan.name} is not available for self-service purchase. Please contact us at hello@technonaire.com`);
  }

  const invoice = await createInvoice(userId, {
    planId: plan.id,
    note: `${plan.name} — $${(plan.priceCents / 100).toFixed(0)}/mo USD. Pay with Stripe Checkout.`,
  });

  const periodEnd = new Date(Date.now() + BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  const updated = await updateUserBilling(userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd.toISOString(),
    clearTrialEnds: true,
    trialUsed: true,
    planId: plan.id,
  });

  return { user: updated, invoice, plan: listPlans().find((p) => p.id === plan.id) };
}

function moneyLabel(cents) {
  return `$${((Number(cents) || 0) / 100).toFixed(0)}`;
}

export function upgradeDifferenceCents(fromPlanId, toPlanId, quantity = 1) {
  const from = getPlan(fromPlanId);
  const to = getPlan(toPlanId);
  const qty = Math.max(1, Number(quantity) || 1);
  return Math.max(0, (to.priceCents - from.priceCents) * qty);
}

async function ensureCustomerPaymentMethod(stripe, customerId, subscription) {
  const subPm = subscription?.default_payment_method;
  let pmId = typeof subPm === "string" ? subPm : subPm?.id || null;
  if (!pmId) {
    const cards = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
      limit: 1,
    });
    pmId = cards.data[0]?.id || null;
  }
  if (!pmId) {
    throw new Error(
      "No card on file for this upgrade. Open Billing → Update card, then try again.",
    );
  }
  const customer = await stripe.customers.retrieve(customerId);
  const existing = customer?.invoice_settings?.default_payment_method;
  const existingId = typeof existing === "string" ? existing : existing?.id;
  if (existingId) return existingId;
  await stripe.customers.update(customerId, {
    invoice_settings: { default_payment_method: pmId },
  });
  return pmId;
}

async function getUsableStripeSubscription(user) {
  if (!isStripeConfigured()) return null;
  const stripe = getStripe();

  if (user?.stripeSubscriptionId) {
    try {
      const sub = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      const ended =
        !sub ||
        sub.status === "canceled" ||
        sub.status === "incomplete_expired" ||
        sub.status === "unpaid";
      if (!ended) return sub;
    } catch {
      // fall through — try customer lookup
    }
  }

  const customerId = user?.stripeCustomerId;
  if (!customerId) return null;
  try {
    const listed = await stripe.subscriptions.list({
      customer: customerId,
      status: "active",
      limit: 5,
    });
    if (listed.data[0]) return listed.data[0];
    const trialing = await stripe.subscriptions.list({
      customer: customerId,
      status: "trialing",
      limit: 1,
    });
    return trialing.data[0] || null;
  } catch {
    return null;
  }
}

async function recurringPriceIdForPlan(stripe, plan, quoted) {
  const { resolveRecurringPlanPrice } = await import("./stripe-catalog");
  const priceId = await resolveRecurringPlanPrice(stripe, {
    region: "usa",
    planId: plan.id,
    planName: plan.name,
    description: plan.description,
    cents: quoted.originalAmount ?? plan.priceCents,
    currency: quoted.currency || BILLING_CURRENCY,
    interval: quoted.interval === "yearly" ? "year" : "month",
    existingPriceId: quoted.stripePriceId,
    productPriceId: quoted.anchorPriceId,
  });
  if (!priceId) throw new Error("This plan has no Stripe price");
  return priceId;
}

async function replaceSubscriptionPrice(stripe, sub, plan, quantity, userId) {
  const itemId = sub.items?.data?.[0]?.id;
  if (!itemId) throw new Error("Could not find your Stripe subscription item");

  const { quotePlanCharge } = await import("./checkout-quote");
  const quoted = await quotePlanCharge({
    region: "usa",
    planId: plan.id,
    billingInterval: "monthly",
    fallbackCents: plan.priceCents,
    userId,
  });
  const priceId = await recurringPriceIdForPlan(stripe, plan, quoted);

  return stripe.subscriptions.update(sub.id, {
    items: [{ id: itemId, price: priceId, quantity }],
    proration_behavior: "none",
    cancel_at_period_end: false,
    metadata: {
      ...(sub.metadata || {}),
      userId: String(userId),
      planId: plan.id,
      liveQuantity: String(quantity),
    },
  });
}

export async function resumeStripeSubscription(userId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can subscribe");

  const sub = await getUsableStripeSubscription(user);
  if (!sub) throw new Error("No active subscription to keep. Subscribe again from Plan.");

  const stripe = getStripe();
  const updatedSub = await stripe.subscriptions.update(sub.id, {
    cancel_at_period_end: false,
  });

  const periodEndSec = stripeSubscriptionPeriodEndSec(updatedSub);
  const plan = getPlan(user.planId);
  const updatedUser = await updateUserBilling(userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: new Date(periodEndSec * 1000).toISOString(),
    clearTrialEnds: true,
    trialUsed: true,
    planId: plan.id,
    stripeCustomerId: String(updatedSub.customer || user.stripeCustomerId || ""),
    stripeSubscriptionId: updatedSub.id,
  });

  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  await voidOpenCheckoutInvoices(userId);
  return {
    url: null,
    differenceCents: 0,
    user: updatedUser,
    billing: billingPublicFields(updatedUser, { sitesUsed, liveSites }),
    invoice: null,
    plan: listPlans().find((p) => p.id === plan.id),
    message: `Cancellation stopped. You stay on ${plan.name}. Next bill is ${plan.priceLabel}.`,
  };
}
export async function upgradeStripeSubscription(userId, planId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");

  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can subscribe");

  // Block Pro plan from being purchased via Stripe
  if (!isPlanPurchasable(planId)) {
    const plan = getPlan(planId);
    throw new Error(`${plan.name} is not available for self-service purchase. Please contact us at hello@technonaire.com`);
  }

  const sub = await getUsableStripeSubscription(user);
  if (!sub) {
    throw new Error(
      "This subscription has already ended. Subscribe again from Plan to start a new monthly package.",
    );
  }

  const current = getPlan(user.planId);
  const plan = getPlan(planId);
  if (plan.id === "free" || plan.priceCents <= 0) {
    throw new Error("Choose a paid package to upgrade to");
  }
  if (planRank(plan.id) <= planRank(current.id)) {
    throw new Error("Pick a higher package to upgrade");
  }

  const liveCount = await countLiveSitesByOwner(userId);
  const quantity = Math.max(1, liveCount);
  const differenceCents = upgradeDifferenceCents(current.id, plan.id, quantity);

  const stripe = getStripe();
  const customerId = String(sub.customer || user.stripeCustomerId || "");
  if (!customerId) throw new Error("No Stripe customer on this account");

  await ensureCustomerPaymentMethod(stripe, customerId, sub);

  if (differenceCents > 0) {
    await stripe.invoiceItems.create({
      customer: customerId,
      amount: differenceCents,
      currency: BILLING_CURRENCY,
      description: `Upgrade ${current.name} → ${plan.name} — difference now; full ${plan.priceLabel} next month`,
    });
    let stripeInvoice = await stripe.invoices.create({
      customer: customerId,
      collection_method: "charge_automatically",
      pending_invoice_items_behavior: "include",
    });
    stripeInvoice = await stripe.invoices.finalizeInvoice(stripeInvoice.id);
    if (stripeInvoice.status !== "paid") {
      try {
        stripeInvoice = await stripe.invoices.pay(stripeInvoice.id);
      } catch (err) {
        throw new Error(
          err?.message ||
            "Could not charge the upgrade difference. Update your card in Billing, then try again.",
        );
      }
    }
    if (stripeInvoice.status !== "paid") {
      throw new Error("Upgrade payment did not complete. Update your card in Billing.");
    }
  }

  const updatedSub = await replaceSubscriptionPrice(stripe, sub, plan, quantity, user.id);

  const periodEndSec = stripeSubscriptionPeriodEndSec(updatedSub);
  const periodEnd = new Date(periodEndSec * 1000).toISOString();

  const invoice = await createInvoice(userId, {
    planId: plan.id,
    amountCents: differenceCents,
    note: `Upgraded ${current.name} → ${plan.name}. Charged ${moneyLabel(differenceCents)} now (difference). Next month: ${plan.priceLabel} × ${quantity} live site${quantity === 1 ? "" : "s"}.`,
  });
  await query(
    `UPDATE invoices SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = $1`,
    [invoice.id],
  );

  const updatedUser = await updateUserBilling(userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd,
    clearTrialEnds: true,
    trialUsed: true,
    planId: plan.id,
    stripeCustomerId: customerId,
    stripeSubscriptionId: updatedSub.id,
  });

  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  return {
    upgraded: true,
    changed: true,
    url: null,
    differenceCents,
    user: updatedUser,
    billing: billingPublicFields(updatedUser, { sitesUsed, liveSites }),
    invoice: await getInvoiceById(invoice.id),
    plan: listPlans().find((p) => p.id === plan.id),
    message: `Upgraded to ${plan.name}. Charged ${moneyLabel(differenceCents)} now (the difference). Starting next month you’ll pay ${plan.priceLabel}.`,
  };
}

/** Downgrade an active Stripe subscription to a lower plan (no Checkout, no charge now). */
export async function downgradeStripeSubscription(userId, planId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");

  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can subscribe");

  const sub = await getUsableStripeSubscription(user);
  if (!sub) {
    throw new Error(
      "This subscription has already ended. Subscribe again from Plan to start a new monthly package.",
    );
  }

  const current = getPlan(user.planId);
  const plan = getPlan(planId);
  if (plan.id === "free" || plan.priceCents <= 0) {
    throw new Error("Choose a paid package to switch to");
  }
  if (planRank(plan.id) >= planRank(current.id)) {
    throw new Error("Pick a lower package to downgrade");
  }

  const liveCount = await countLiveSitesByOwner(userId);
  const quantity = Math.max(1, liveCount);
  const stripe = getStripe();
  const customerId = String(sub.customer || user.stripeCustomerId || "");
  if (!customerId) throw new Error("No Stripe customer on this account");

  const updatedSub = await replaceSubscriptionPrice(stripe, sub, plan, quantity, user.id);
  const periodEndSec = stripeSubscriptionPeriodEndSec(updatedSub);
  const periodEnd = new Date(periodEndSec * 1000).toISOString();

  const invoice = await createInvoice(userId, {
    planId: plan.id,
    amountCents: 0,
    note: `Downgraded ${current.name} → ${plan.name}. No charge now. Next month: ${plan.priceLabel} × ${quantity} live site${quantity === 1 ? "" : "s"}.`,
  });
  await query(
    `UPDATE invoices SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = $1`,
    [invoice.id],
  );

  const updatedUser = await updateUserBilling(userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd,
    clearTrialEnds: true,
    trialUsed: true,
    planId: plan.id,
    stripeCustomerId: customerId,
    stripeSubscriptionId: updatedSub.id,
  });

  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  return {
    downgraded: true,
    changed: true,
    url: null,
    differenceCents: 0,
    user: updatedUser,
    billing: billingPublicFields(updatedUser, { sitesUsed, liveSites }),
    invoice: await getInvoiceById(invoice.id),
    plan: listPlans().find((p) => p.id === plan.id),
    message: `Switched to ${plan.name}. No charge now — you keep access on this billing period. Starting next month you’ll pay ${plan.priceLabel}.`,
  };
}

/**
 * Cancel subscription at period end (no proration)
 * User keeps access until current period ends, then reverts to Free plan
 */
export async function cancelStripeSubscription(userId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");

  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can cancel subscriptions");

  const sub = await getUsableStripeSubscription(user);
  if (!sub) {
    throw new Error("No active subscription to cancel");
  }

  const stripe = getStripe();
  
  // Cancel at period end (user keeps access until then)
  const updatedSub = await stripe.subscriptions.update(sub.id, {
    cancel_at_period_end: true,
  });

  const periodEndSec = stripeSubscriptionPeriodEndSec(updatedSub);
  const periodEnd = new Date(periodEndSec * 1000);

  // Keep subscription status as active until period ends
  const updatedUser = await updateUserBilling(userId, {
    subscriptionStatus: "canceled", // canceled but still active until period end
    currentPeriodEnd: periodEnd.toISOString(),
  });

  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  
  return {
    canceled: true,
    user: updatedUser,
    billing: billingPublicFields(updatedUser, { sitesUsed, liveSites }),
    periodEnd: periodEnd.toISOString(),
    message: `Subscription canceled. You keep access until ${periodEnd.toLocaleDateString()}. After that, your sites will be unpublished and custom domains/subdomains will be released within 30 days.`,
  };
}

/** Create Stripe Checkout session for a plan (sandbox or live). */
export async function createStripeCheckout(userId, planId = "starter", { returnTo, billingInterval = "monthly", couponCode = "" } = {}) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");

  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can subscribe");

  const plan = getPlan(planId);
  if (plan.id === "free" || plan.priceCents <= 0) {
    throw new Error("Choose a paid package to checkout with Stripe");
  }

  const interval = billingInterval === "yearly" ? "yearly" : "monthly";
  const existingSub = await getUsableStripeSubscription(user);
  if (existingSub && isSubscriptionActive(user) && interval !== "yearly") {
    const currentRank = planRank(user.planId || "free");
    const nextRank = planRank(plan.id);
    if (nextRank > currentRank) {
      return upgradeStripeSubscription(userId, plan.id);
    }
    if (nextRank < currentRank) {
      return downgradeStripeSubscription(userId, plan.id);
    }
    if (plan.id === normalizePlanId(user.planId)) {
      return resumeStripeSubscription(userId);
    }
  }

  const stripe = getStripe();
  const base = appBaseUrl();
  const urls = profileCheckoutUrls(base, { returnTo, fallback: "plan" });

  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name || undefined,
      metadata: { userId: String(user.id) },
    });
    customerId = customer.id;
    await updateUserBilling(user.id, { stripeCustomerId: customerId });
  }

  await voidOpenCheckoutInvoices(userId);

  const previousSubscriptionId = user.stripeSubscriptionId || "";
  const changeKind =
    previousSubscriptionId && user.planId && planRank(plan.id) > planRank(user.planId)
      ? "upgrade"
      : previousSubscriptionId && user.planId && planRank(plan.id) < planRank(user.planId)
        ? "downgrade"
        : "subscribe";

  const liveCount = await countLiveSitesByOwner(userId);
  const quantity = Math.max(1, liveCount);
  const { quotePlanCharge } = await import("./checkout-quote");
  const quoted = await quotePlanCharge({
    region: "usa",
    planId: plan.id,
    billingInterval: interval,
    couponCode,
    fallbackCents: plan.priceCents,
    userId,
  });
  if (quoted.couponError) throw new Error(quoted.couponError);
  if (quoted.discount && !quoted.stripeCouponId) {
    throw new Error("Could not apply the discount in Stripe. Try again.");
  }
  const priceId = await recurringPriceIdForPlan(stripe, plan, quoted);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: String(user.id),
    success_url: urls.success_url,
    cancel_url: urls.cancel_url,
    // Sandbox / standard Checkout — Managed Payments requires extra tax setup
    managed_payments: { enabled: false },
    ...cardOnlyCheckoutParams(),
    discounts: quoted.stripeCouponId ? [{ coupon: quoted.stripeCouponId }] : undefined,
    line_items: [
      {
        quantity,
        price: priceId,
      },
    ],
    metadata: {
      userId: String(user.id),
      planId: plan.id,
      previousSubscriptionId,
      changeKind,
      liveQuantity: String(quantity),
      returnTo: urls.returnTo,
      billingInterval: quoted.interval,
      discountId: quoted.discount?.id ? String(quoted.discount.id) : "",
    },
    subscription_data: {
      metadata: {
        userId: String(user.id),
        planId: plan.id,
        liveQuantity: String(quantity),
        billingInterval: quoted.interval,
        discountId: quoted.discount?.id ? String(quoted.discount.id) : "",
      },
    },
  }, cardOnlyCheckoutRequestOptions());

  return {
    url: session.url,
    sessionId: session.id,
    invoice: null,
    plan: listPlans().find((p) => p.id === plan.id),
  };
}

function assertWebsiteRoom(user) {
  const currentSlots = Math.min(MAX_WEBSITE_SLOTS, Math.max(1, Number(user.siteSlots) || 1));
  if (currentSlots >= MAX_WEBSITE_SLOTS) {
    throw new Error(
      `You've reached the account limit of ${MAX_WEBSITE_SLOTS} websites. Contact us if you need more.`,
    );
  }
}

async function grantFreeWebsite(user, plan) {
  if (await ownerHasFreeWebsite(user.id)) {
    throw new Error(
      "You can only have one website on the Free plan. Choose Starter, Custom, or Domain for another website.",
    );
  }
  assertWebsiteRoom(user);
  const updated = await incrementSiteSlots(user.id, 1);
  return {
    granted: true,
    slotPlanId: plan.id,
    user: updated,
    message: `Added a website on ${plan.name}. Name it to create it.`,
  };
}

/** Full plan price for one website. Same plan or a different plan both use this price. */
async function quoteWebsitePlan(user, plan, billingInterval) {
  const { quotePlanCharge } = await import("./checkout-quote");
  return quotePlanCharge({
    region: "usa",
    planId: plan.id,
    mode: "subscribe",
    billingInterval: billingInterval === "yearly" ? "yearly" : "monthly",
    userId: user.id,
  });
}

/**
 * Add one website on a chosen plan.
 * Free grants the website immediately. A paid plan charges that plan's full price.
 */
export async function buyExtraSiteSlot(userId, slotPlanId, { returnTo, billingInterval } = {}) {
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can add a website");

  const plan = slotPlanId ? getPlan(slotPlanId) : resolveActivePlan(user);
  if (plan.id !== "free" && !isPlanPurchasable(plan.id)) {
    throw new Error(`${plan.name} is not available for self-service purchase. Please contact us.`);
  }
  if (plan.id === "free") return grantFreeWebsite(user, plan);
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");

  assertWebsiteRoom(user);
  const quoted = await quoteWebsitePlan(user, plan, billingInterval);
  if (quoted.originalAmount == null || quoted.originalAmount < 0) {
    throw new Error("This plan has no price for that billing period");
  }
  if (!(quoted.finalAmount > 0)) return grantFreeWebsite(user, plan);

  const { formatRegionAmount } = await import("./plan-price-label");
  const period = quoted.interval === "yearly" ? "year" : "month";
  const priceLabel = formatRegionAmount(quoted.finalAmount, (quoted.currency || "usd").toUpperCase(), {
    per: period,
  });
  const slotLabel = `${plan.name} website · ${priceLabel}`;

  const stripe = getStripe();
  const base = appBaseUrl();
  const urls = profileCheckoutUrls(base, { returnTo, fallback: "plan" });

  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name || undefined,
      metadata: { userId: String(user.id) },
    });
    customerId = customer.id;
    await updateUserBilling(user.id, { stripeCustomerId: customerId });
  }

  const priceId = await recurringPriceIdForPlan(stripe, plan, quoted);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: String(user.id),
    success_url: urls.success_url,
    cancel_url: urls.cancel_url,
    managed_payments: { enabled: false },
    ...cardOnlyCheckoutParams(),
    discounts: quoted.stripeCouponId ? [{ coupon: quoted.stripeCouponId }] : undefined,
    line_items: [
      {
        quantity: 1,
        price: priceId,
      },
    ],
    subscription_data: {
      metadata: {
        userId: String(user.id),
        planId: plan.id,
        slotPlanId: plan.id,
        addonId: "site_plus_1",
        kind: "addon",
        billingInterval: quoted.interval,
      },
    },
    metadata: {
      userId: String(user.id),
      addonId: "site_plus_1",
      planId: plan.id,
      slotPlanId: plan.id,
      kind: "addon",
      note: slotLabel,
      returnTo: urls.returnTo,
    },
  }, cardOnlyCheckoutRequestOptions());

  return { url: session.url, sessionId: session.id, granted: false, slotPlanId: plan.id };
}

/** One-time Stripe Checkout for website slot add-ons. */
export async function createStripeAddonCheckout(userId, addonId, { returnTo } = {}) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can buy add-ons");

  const addon = getAddon(addonId);
  if (!addon || !PUBLIC_ADDON_IDS.includes(addon.id)) throw new Error("Unknown add-on");

  if (addon.id === "site_plus_1") {
    const result = await buyExtraSiteSlot(userId, null, { returnTo });
    return {
      ...result,
      invoice: null,
      addon: listAddons().find((item) => item.id === addon.id),
    };
  }
  if (!addon.imageSlots) {
    const paid = await listPaidAddonIds(user.id);
    if (paid.includes(addon.id)) {
      throw new Error(`${addon.name} is already paid. Technonaire will complete this service for you.`);
    }
  }

  const stripe = getStripe();
  const base = appBaseUrl();
  const urls = addon.imageSlots
    ? {
        success_url: `${base}/settings/media?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/settings/media?checkout=cancel`,
        returnTo: "media",
      }
    : profileCheckoutUrls(base, { returnTo, fallback: "plan" });

  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name || undefined,
      metadata: { userId: String(user.id) },
    });
    customerId = customer.id;
    await updateUserBilling(user.id, { stripeCustomerId: customerId });
  }

  const { ensureStripeOneTimePrice } = await import("./stripe-catalog");
  const addonPrice = await ensureStripeOneTimePrice(stripe, {
    catalogKey: `addon:${addon.id}`,
    name: `Easy Website — ${addon.name}`,
    description: addon.description,
    cents: addon.priceCents,
    currency: BILLING_CURRENCY,
    metadata: { addonId: addon.id },
  });
  if (!addonPrice.priceId) throw new Error("This add-on has no Stripe price");

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer: customerId,
    client_reference_id: String(user.id),
    success_url: urls.success_url,
    cancel_url: urls.cancel_url,
    managed_payments: { enabled: false },
    ...cardOnlyCheckoutParams(),
    line_items: [
      {
        quantity: 1,
        price: addonPrice.priceId,
      },
    ],
    metadata: {
      userId: String(user.id),
      addonId: addon.id,
      kind: "addon",
      returnTo: urls.returnTo,
    },
  }, cardOnlyCheckoutRequestOptions());

  return {
    url: session.url,
    sessionId: session.id,
    invoice: null,
    addon: listAddons().find((a) => a.id === addon.id),
  };
}

export async function syncCheckoutSession(sessionId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(String(sessionId), {
    expand: ["subscription"],
  });
  if (session.payment_status !== "paid" && session.status !== "complete") {
    return { ok: false, reason: "not_paid" };
  }
  let applied;
  if (session.mode === "payment" || session.metadata?.kind === "addon") {
    applied = await applyAddonCheckoutSession(session);
  } else {
    applied = await applyCheckoutSession(session);
  }
  const userId = Number(session.metadata?.userId || session.client_reference_id);
  const user = applied?.user || publicUser(await getUserById(userId));
  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  const invoice = applied?.invoice || null;
  return {
    ok: true,
    user,
    billing: billingPublicFields(user, { sitesUsed, liveSites }),
    invoices: await listInvoicesForUser(userId),
    invoice,
    invoiceUrl: invoice?.id ? `/invoice/${invoice.id}` : null,
    kind: session.metadata?.kind || session.mode,
    addonId: session.metadata?.addonId || null,
    slotPlanId: session.metadata?.slotPlanId || null,
    returnTo: normalizeBillingReturnTo(session.metadata?.returnTo, "plan"),
  };
}

export async function applyAddonCheckoutSession(session) {
  const userId = Number(session.metadata?.userId || session.client_reference_id);
  const addonId = session.metadata?.addonId;
  const invoiceId = session.metadata?.invoiceId;
  const slotPlanId = session.metadata?.slotPlanId || null;
  if (!Number.isFinite(userId)) throw new Error("Missing user on Stripe session");

  const addon = getAddon(addonId);
  if (!addon) throw new Error("Unknown add-on on Stripe session");

  if (typeof session.customer === "string") {
    await updateUserBilling(userId, { stripeCustomerId: session.customer });
  }

  let paidInvoice = null;
  if (invoiceId) {
    const inv = await getInvoiceById(invoiceId);
    if (inv && inv.status !== "paid") {
      const result = await grantAddonPurchase(invoiceId);
      paidInvoice = result.invoice;
    } else if (!inv) {
      const created = await createInvoice(userId, {
        addonId: addon.id,
        note: session.metadata?.note || `${addon.name} — paid via Stripe`,
        stripeSessionId: session.id,
        slotPlanId,
      });
      const result = await grantAddonPurchase(created.id);
      paidInvoice = result.invoice;
    } else {
      paidInvoice = inv;
    }
  } else {
    const existing = await getInvoiceByStripeSession(session.id);
    if (existing && existing.status !== "paid") {
      const result = await grantAddonPurchase(existing.id);
      paidInvoice = result.invoice;
    } else if (!existing) {
      const created = await createInvoice(userId, {
        addonId: addon.id,
        note: session.metadata?.note || `${addon.name} — paid via Stripe`,
        stripeSessionId: session.id,
        slotPlanId,
      });
      const result = await grantAddonPurchase(created.id);
      paidInvoice = result.invoice;
    } else {
      paidInvoice = existing;
    }
  }

  if (addon.id === "site_plus_1" && session.subscription) {
    await keepExtraWebsiteOnSubscription(userId, session);
  }

  return {
    user: publicUser(await getUserById(userId)),
    invoice: paidInvoice,
  };
}

/** Checkout for another website starts a subscription. Fold it into the account subscription so it renews monthly with the plan. */
async function keepExtraWebsiteOnSubscription(userId, session) {
  const stripe = getStripe();
  let created = session.subscription;
  if (typeof created === "string") {
    created = await stripe.subscriptions.retrieve(created, { expand: ["items.data"] });
  }
  if (!created?.id || created.status === "canceled") return;

  const user = await getUserById(userId);
  const existingId = user?.stripeSubscriptionId || "";
  const price = created.items?.data?.[0]?.price;
  const priceId = typeof price === "string" ? price : price?.id;
  const planId = session.metadata?.slotPlanId || session.metadata?.planId || user?.planId || "";

  if (!existingId || existingId === created.id) {
    const item = created.items?.data?.[0];
    if (item?.id) {
      await stripe.subscriptionItems.update(item.id, {
        metadata: {
          ...(item.metadata || {}),
          planId,
          paidQuantity: String(item.quantity || 1),
        },
      });
    }
    const billingUpdate = {
      subscriptionStatus: "active",
      stripeCustomerId: typeof session.customer === "string" ? session.customer : user?.stripeCustomerId,
      stripeSubscriptionId: created.id,
    };
    if (normalizePlanId(user?.planId || "free") === "free" && planId) billingUpdate.planId = planId;
    await updateUserBilling(userId, billingUpdate);
    return;
  }

  if (priceId) {
    const existing = await stripe.subscriptions.retrieve(existingId);
    const match = (existing.items?.data || []).find((item) => (item.price?.id || item.price) === priceId);
    if (match) {
      const nextQty = Number(match.quantity || 1) + Number(created.items?.data?.[0]?.quantity || 1);
      await stripe.subscriptions.update(existingId, {
        items: [{
          id: match.id,
          quantity: nextQty,
          metadata: {
            ...(match.metadata || {}),
            planId,
            paidQuantity: String(nextQty),
          },
        }],
        proration_behavior: "none",
      });
    } else {
      await stripe.subscriptions.update(existingId, {
        items: [{
          price: priceId,
          quantity: 1,
          metadata: { planId, paidQuantity: "1" },
        }],
        proration_behavior: "none",
      });
    }
  }

  try {
    await stripe.subscriptions.cancel(created.id, { prorate: false, invoice_now: false });
  } catch (err) {
    console.warn("Could not cancel the extra-website checkout subscription:", err.message);
  }
}

export async function applyCheckoutSession(session) {
  const userId = Number(session.metadata?.userId || session.client_reference_id);
  const planId = session.metadata?.planId || DEFAULT_PLAN_ID;
  const invoiceId = session.metadata?.invoiceId;
  if (!Number.isFinite(userId)) throw new Error("Missing user on Stripe session");

  const plan = getPlan(planId);
  let subscription = session.subscription;
  if (typeof subscription === "string") {
    subscription = await getStripe().subscriptions.retrieve(subscription, {
      expand: ["items.data"],
    });
  }

  const periodEndSec = stripeSubscriptionPeriodEndSec(subscription);
  const periodEnd = new Date(periodEndSec * 1000).toISOString();
  const newSubId = typeof subscription === "object" ? subscription?.id : subscription;
  const previousSubscriptionId = String(session.metadata?.previousSubscriptionId || "").trim();

  // Upgrade/downgrade: stop the old Stripe subscription so only the new plan bills
  if (
    previousSubscriptionId &&
    newSubId &&
    previousSubscriptionId !== newSubId &&
    isStripeConfigured()
  ) {
    try {
      await getStripe().subscriptions.cancel(previousSubscriptionId);
    } catch (err) {
      console.warn("Could not cancel previous Stripe subscription:", err.message);
    }
  }

  // Cancel any other active subscriptions on this customer (avoids duplicate monthly charges)
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;
  if (customerId && newSubId && isStripeConfigured()) {
    try {
      const others = await getStripe().subscriptions.list({
        customer: customerId,
        status: "active",
        limit: 20,
      });
      for (const sub of others.data) {
        if (sub.id !== newSubId) {
          try {
            await getStripe().subscriptions.cancel(sub.id);
          } catch (err) {
            console.warn("Could not cancel duplicate Stripe subscription:", sub.id, err.message);
          }
        }
      }
    } catch (err) {
      console.warn("Could not list Stripe subscriptions for cleanup:", err.message);
    }
  }

  await updateUserBilling(userId, {
    subscriptionStatus: "active",
    currentPeriodEnd: periodEnd,
    clearTrialEnds: true,
    trialUsed: true,
    planId: plan.id,
    stripeCustomerId: customerId,
    stripeSubscriptionId: newSubId,
  });

  const discountId = Number(session.metadata?.discountId);
  if (Number.isFinite(discountId) && discountId > 0) {
    try {
      const { redeemDiscount } = await import("./discounts");
      await redeemDiscount(discountId, userId, newSubId || null);
    } catch (err) {
      console.error("Discount redemption failed:", err);
    }
  }

  if (invoiceId) {
    await query(
      `UPDATE invoices
       SET status = 'paid', paid_at = now(), updated_at = now(), stripe_session_id = COALESCE(stripe_session_id, $2)
       WHERE id = $1`,
      [Number(invoiceId), session.id],
    );
  } else {
    const existing = await getInvoiceByStripeSession(session.id);
    if (existing && existing.status !== "paid") {
      await markInvoicePaid(existing.id, { planId: plan.id });
    } else if (!existing) {
      const inv = await createInvoice(userId, {
        planId: plan.id,
        note: `${plan.name} — paid via Stripe`,
        stripeSessionId: session.id,
      });
      await markInvoicePaid(inv.id, { planId: plan.id });
    }
  }

  const paidInvoice =
    (invoiceId ? await getInvoiceById(invoiceId) : null) ||
    (await getInvoiceByStripeSession(session.id));

  return {
    user: publicUser(await getUserById(userId)),
    invoice: paidInvoice,
  };
}

function subscriptionCustomerId(subscription) {
  const customer = subscription?.customer;
  return typeof customer === "string" ? customer : customer?.id || "";
}

function subscriptionOwnedByUser(subscription, user) {
  if (!subscription || !user) return false;
  const metaUser = Number(subscription.metadata?.userId);
  const metaKnown = Number.isFinite(metaUser) && metaUser > 0;
  if (metaKnown && metaUser !== Number(user.id)) return false;
  const customerId = subscriptionCustomerId(subscription);
  if (user.stripeCustomerId && customerId && customerId !== user.stripeCustomerId) return false;
  if (metaKnown && metaUser === Number(user.id)) return true;
  return Boolean(customerId && user.stripeCustomerId && customerId === user.stripeCustomerId);
}

/** Prefer subscription metadata, then the Stripe Price metadata. Never guess Free for a paid price. */
async function planIdFromStripeSubscription(subscription) {
  const explicit = normalizePlanId(subscription?.metadata?.planId);
  if (explicit && PLANS[explicit] && explicit !== "free") return explicit;
  const price = subscription?.items?.data?.[0]?.price;
  const fromPriceObject = normalizePlanId(typeof price === "object" ? price?.metadata?.planId : "");
  if (fromPriceObject && PLANS[fromPriceObject] && fromPriceObject !== "free") return fromPriceObject;
  const priceId = typeof price === "string" ? price : price?.id;
  if (priceId && isStripeConfigured()) {
    try {
      const fullPrice = await getStripe().prices.retrieve(priceId);
      const fromPrice = normalizePlanId(fullPrice.metadata?.planId);
      if (fromPrice && PLANS[fromPrice] && fromPrice !== "free") return fromPrice;
    } catch (err) {
      console.warn("Could not read plan from Stripe price:", err.message);
    }
  }
  if (explicit && PLANS[explicit]) return explicit;
  return DEFAULT_PLAN_ID;
}

async function assignPaidPlanToPrimarySite(userId, planId) {
  const plan = normalizePlanId(planId);
  if (!plan || plan === "free" || !PLANS[plan]) return;
  await query(
    `UPDATE sites
     SET plan_id = $2, updated_at = now()
     WHERE id = (
       SELECT id FROM sites
       WHERE owner_id = $1
       ORDER BY created_at ASC, id ASC
       LIMIT 1
     )
       AND owner_id = $1
       AND plan_id IN ('free', '')`,
    [Number(userId), plan],
  );
}

async function cancelOtherLiveSubscriptions(customerId, keepId) {
  if (!customerId || !keepId || !isStripeConfigured()) return;
  const stripe = getStripe();
  try {
    const listed = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 20,
    });
    for (const sub of listed.data || []) {
      if (sub.id === keepId) continue;
      if (sub.status !== "active" && sub.status !== "trialing") continue;
      try {
        await stripe.subscriptions.cancel(sub.id);
      } catch (err) {
        console.warn("Could not cancel duplicate Stripe subscription:", sub.id, err.message);
      }
    }
  } catch (err) {
    console.warn("Could not list Stripe subscriptions for cleanup:", err.message);
  }
}

async function subscriptionForPayment(stripe, user, { subscriptionId, paymentIntentId } = {}) {
  if (subscriptionId) {
    return stripe.subscriptions.retrieve(String(subscriptionId), {
      expand: ["items.data.price"],
    });
  }
  if (!paymentIntentId) return null;
  const paymentIntent = await stripe.paymentIntents.retrieve(String(paymentIntentId));
  const metaSub = paymentIntent.metadata?.subscriptionId;
  if (metaSub) {
    return stripe.subscriptions.retrieve(metaSub, { expand: ["items.data.price"] });
  }
  const invoiceRef = paymentIntent.invoice;
  const invoiceId = typeof invoiceRef === "string" ? invoiceRef : invoiceRef?.id;
  if (invoiceId) {
    const invoice =
      typeof invoiceRef === "object" && (invoiceRef.subscription || invoiceRef.parent)
        ? invoiceRef
        : await stripe.invoices.retrieve(invoiceId);
    const subRef = invoice.subscription || invoice.parent?.subscription_details?.subscription;
    const subId = typeof subRef === "string" ? subRef : subRef?.id;
    if (subId) {
      return stripe.subscriptions.retrieve(subId, { expand: ["items.data.price"] });
    }
  }
  if (!user?.stripeCustomerId) return null;
  const listed = await stripe.subscriptions.list({
    customer: user.stripeCustomerId,
    status: "all",
    limit: 20,
  });
  const owned = (listed.data || [])
    .filter((sub) => subscriptionOwnedByUser(sub, user))
    .sort((a, b) => (b.created || 0) - (a.created || 0));
  const live = owned.find((sub) => sub.status === "active" || sub.status === "trialing") || owned[0];
  if (!live) return null;
  return stripe.subscriptions.retrieve(live.id, { expand: ["items.data.price"] });
}

/**
 * Payment Element checkout does not emit checkout.session.completed.
 * Apply the paid plan here so the account does not stay Free when the webhook is late or missing.
 */
export async function confirmPaidSubscription(userId, { subscriptionId, paymentIntentId, mode } = {}) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  const stripe = getStripe();
  let subscription = await subscriptionForPayment(stripe, user, { subscriptionId, paymentIntentId });
  if (!subscription?.id) throw new Error("Could not find the subscription for this payment");
  if (!subscriptionOwnedByUser(subscription, user)) {
    throw new Error("This payment belongs to another account");
  }

  let paid = subscription.status === "active" || subscription.status === "trialing";
  if (!paid && paymentIntentId) {
    const paymentIntent = await stripe.paymentIntents.retrieve(String(paymentIntentId));
    if (paymentIntent.status === "succeeded") {
      subscription = await stripe.subscriptions.retrieve(subscription.id, {
        expand: ["items.data.price"],
      });
      paid = true;
      if (subscription.status !== "active" && subscription.status !== "trialing") {
        subscription = { ...subscription, status: "active" };
      }
    }
  }
  if (!paid) {
    throw new Error(`Payment received, but the subscription is ${subscription.status || "incomplete"}`);
  }

  const isSlot = mode === "buy-slot" || subscription.metadata?.mode === "buy-slot";
  const keepCurrentPlan = isSlot && normalizePlanId(user.planId) !== "free";
  const updated = await applyStripeSubscription(
    keepCurrentPlan
      ? {
          ...subscription,
          metadata: {
            ...(subscription.metadata || {}),
            userId: String(user.id),
            planId: normalizePlanId(user.planId),
          },
        }
      : subscription,
  );

  if (isSlot) {
    const existing = await getInvoiceByStripeSession(subscription.id);
    if (!existing) {
      const slotPlan = await planIdFromStripeSubscription(subscription);
      const created = await createInvoice(user.id, {
        addonId: "site_plus_1",
        note: `${getPlan(slotPlan).name} website — paid via Stripe`,
        stripeSessionId: subscription.id,
        slotPlanId: slotPlan,
      });
      await grantAddonPurchase(created.id);
    }
  }

  if (!isSlot) {
    await cancelOtherLiveSubscriptions(subscriptionCustomerId(subscription), subscription.id);
  }
  return updated;
}

/** If Stripe already has a live subscription, copy it onto an account that is still Free. */
export async function syncStripeSubscriptionForUser(userId) {
  if (!isStripeConfigured()) return null;
  const user = await getUserById(userId);
  if (!user) return null;
  if (isSubscriptionActive(user) && normalizePlanId(user.planId) !== "free") {
    return publicUser(user);
  }

  const stripe = getStripe();
  let customerId = user.stripeCustomerId || "";
  if (!customerId && user.email) {
    const customers = await stripe.customers.list({ email: user.email, limit: 10 });
    const matches = (customers.data || []).filter((customer) => {
      const metaUser = Number(customer.metadata?.userId);
      if (Number.isFinite(metaUser) && metaUser > 0) return metaUser === Number(user.id);
      return String(customer.email || "").toLowerCase() === String(user.email).toLowerCase();
    });
    const tagged = matches.find((customer) => Number(customer.metadata?.userId) === Number(user.id));
    customerId = tagged?.id || (matches.length === 1 ? matches[0].id : "");
  }
  if (!customerId) return publicUser(user);

  const owner = user.stripeCustomerId ? user : { ...user, stripeCustomerId: customerId };
  const listed = await stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 20,
  });
  const live = (listed.data || [])
    .filter((sub) => sub.status === "active" || sub.status === "trialing")
    .filter((sub) => subscriptionOwnedByUser(sub, owner))
    .sort((a, b) => (b.created || 0) - (a.created || 0));
  if (!live.length) return publicUser(user);

  const full = await stripe.subscriptions.retrieve(live[0].id, { expand: ["items.data.price"] });
  return applyStripeSubscription(full);
}

export async function applyStripeSubscription(subscription) {
  const userId = Number(subscription.metadata?.userId);
  const planId = await planIdFromStripeSubscription(subscription);

  let resolvedUserId = userId;
  if (!Number.isFinite(resolvedUserId)) {
    const { rows } = await query(
      `SELECT id FROM users WHERE stripe_customer_id = $1 LIMIT 1`,
      [subscription.customer],
    );
    if (!rows[0]) return null;
    resolvedUserId = Number(rows[0].id);
  }

  const status = subscription.status;
  if (status === "active" || status === "trialing") {
    const periodEnd = new Date(stripeSubscriptionPeriodEndSec(subscription) * 1000).toISOString();
    const updated = await updateUserBilling(resolvedUserId, {
      subscriptionStatus: status === "trialing" ? "trialing" : "active",
      currentPeriodEnd: periodEnd,
      planId,
      stripeCustomerId: String(subscription.customer),
      stripeSubscriptionId: subscription.id,
      trialUsed: true,
      clearTrialEnds: status !== "trialing",
    });
    if (normalizePlanId(planId) !== "free") {
      await assignPaidPlanToPrimarySite(resolvedUserId, planId);
    }
    return updated;
  }

  if (status === "canceled" || status === "unpaid" || status === "incomplete_expired") {
    const current = await getUserById(resolvedUserId);
    if (current?.stripeSubscriptionId && current.stripeSubscriptionId !== subscription.id) {
      return publicUser(current);
    }
    return updateUserBilling(resolvedUserId, {
      subscriptionStatus: "canceled",
      clearTrialEnds: true,
      stripeSubscriptionId: subscription.id,
      clearStripeSubscription: status === "canceled",
    });
  }

  return publicUser(await getUserById(resolvedUserId));
}

export async function createBillingPortal(userId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user?.stripeCustomerId) throw new Error("No Stripe customer on this account");
  const stripe = getStripe();
  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${appBaseUrl()}/settings/billing`,
  });
  return { url: session.url };
}

export async function cancelSubscription(userId) {
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only site owners can cancel");

  if (isStripeConfigured() && user.stripeSubscriptionId) {
    const stripe = getStripe();
    await stripe.subscriptions.update(user.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });
  }

  return updateUserBilling(userId, {
    subscriptionStatus: "canceled",
    clearTrialEnds: true,
  });
}

/** Create a SetupIntent to collect payment method without charging (for on-site flow). */
export async function createSetupIntent(userId) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only owners can add payment methods");

  const stripe = getStripe();
  let customerId = user.stripeCustomerId;

  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      name: user.name || undefined,
      metadata: { userId: String(user.id) },
    });
    customerId = customer.id;
    await updateUserBilling(user.id, { stripeCustomerId: customerId });
  }

  const setupIntent = await stripe.setupIntents.create({
    customer: customerId,
    payment_method_types: ["card"],
    usage: "off_session",
    metadata: {
      userId: String(user.id),
    },
  });

  return {
    clientSecret: setupIntent.client_secret,
    customerId,
  };
}

/** Subscribe to a plan on-site using the customer's saved payment method. */
export async function subscribeWithSavedCard(userId, planId = "starter", { billingInterval = "monthly", couponCode = "" } = {}) {
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only owners can subscribe");

  const plan = getPlan(planId);
  
  // Block Pro plan from being purchased via Stripe
  if (!isPlanPurchasable(planId)) {
    throw new Error(`${plan.name} is not available for self-service purchase. Please contact us at hello@technonaire.com`);
  }
  
  if (plan.id === "free" || plan.priceCents <= 0) {
    throw new Error("Choose a paid package to subscribe");
  }

  const interval = billingInterval === "yearly" ? "yearly" : "monthly";
  const existingSub = await getUsableStripeSubscription(user);
  if (existingSub && isSubscriptionActive(user) && interval !== "yearly") {
    const currentRank = planRank(user.planId || "free");
    const nextRank = planRank(plan.id);
    if (nextRank > currentRank) {
      return upgradeStripeSubscription(userId, plan.id);
    }
    if (nextRank < currentRank) {
      return downgradeStripeSubscription(userId, plan.id);
    }
    if (plan.id === normalizePlanId(user.planId)) {
      return resumeStripeSubscription(userId);
    }
  }

  const stripe = getStripe();
  const customerId = user.stripeCustomerId;
  if (!customerId) throw new Error("No Stripe customer on this account");

  const customer = await stripe.customers.retrieve(customerId);
  if (!customer || customer.deleted) throw new Error("Stripe customer not found");

  let pmId = customer.invoice_settings?.default_payment_method;
  pmId = typeof pmId === "string" ? pmId : pmId?.id || null;

  if (!pmId) {
    const cards = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
      limit: 1,
    });
    pmId = cards.data[0]?.id || null;
  }

  if (!pmId) {
    throw new Error("No payment method on file. Add a card first.");
  }

  await voidOpenCheckoutInvoices(userId);

  const liveCount = await countLiveSitesByOwner(userId);
  const quantity = Math.max(1, liveCount);
  const { quotePlanCharge } = await import("./checkout-quote");
  const quoted = await quotePlanCharge({
    region: "usa",
    planId: plan.id,
    billingInterval: interval,
    couponCode,
    fallbackCents: plan.priceCents,
    userId,
  });
  if (quoted.couponError) throw new Error(quoted.couponError);
  if (quoted.discount && !quoted.stripeCouponId) {
    throw new Error("Could not apply the discount in Stripe. Try again.");
  }
  const priceId = await recurringPriceIdForPlan(stripe, plan, quoted);

  const created = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: priceId, quantity }],
    discounts: quoted.stripeCouponId ? [{ coupon: quoted.stripeCouponId }] : undefined,
    default_payment_method: pmId,
    payment_behavior: "default_incomplete",
    expand: ["latest_invoice"],
    metadata: {
      userId: String(user.id),
      planId: plan.id,
      liveQuantity: String(quantity),
      billingInterval: quoted.interval,
      discountId: quoted.discount?.id ? String(quoted.discount.id) : "",
    },
  });

  let subscription = created;
  const openInvoice = created.latest_invoice;
  const invoiceId = typeof openInvoice === "string" ? openInvoice : openInvoice?.id;
  const amountDue = typeof openInvoice === "object" ? Number(openInvoice?.amount_due ?? openInvoice?.total ?? 0) : null;
  if (invoiceId && (amountDue == null || amountDue > 0) && (typeof openInvoice !== "object" || openInvoice.status !== "paid")) {
    try {
      await stripe.invoices.pay(invoiceId, { payment_method: pmId });
    } catch (err) {
      try {
        await stripe.subscriptions.cancel(created.id);
      } catch (cancelError) {
        console.warn("Could not cancel the unpaid subscription:", cancelError.message);
      }
      throw new Error(err.message || "Card was declined");
    }
  }
  subscription = await stripe.subscriptions.retrieve(created.id);
  if (subscription.status !== "active" && subscription.status !== "trialing") {
    throw new Error(`Payment did not activate the subscription (${subscription.status})`);
  }

  const invoice = await createInvoice(userId, {
    planId: plan.id,
    note: `${plan.name} — paid on-site via Stripe`,
  });
  await query(
    `UPDATE invoices SET status = 'paid', paid_at = now(), updated_at = now() WHERE id = $1`,
    [invoice.id],
  );

  const updatedUser = await applyStripeSubscription(subscription);

  if (quoted.discount?.id) {
    try {
      const { redeemDiscount } = await import("./discounts");
      await redeemDiscount(quoted.discount.id, userId, subscription.id);
    } catch (err) {
      console.error("Discount redemption failed:", err);
    }
  }

  const sitesUsed = await countSitesByOwner(userId);
  const liveSites = await countLiveSitesByOwner(userId);
  const { formatRegionAmount } = await import("./plan-price-label");
  const period = quoted.interval === "yearly" ? "year" : "month";
  const chargedLabel = formatRegionAmount(quoted.finalAmount, (quoted.currency || "usd").toUpperCase(), {
    per: quoted.finalAmount > 0 ? period : null,
  });
  return {
    subscription,
    user: updatedUser,
    billing: billingPublicFields(updatedUser, { sitesUsed, liveSites }),
    invoice: await getInvoiceById(invoice.id),
    plan: listPlans().find((p) => p.id === plan.id),
    message: `Subscribed to ${plan.name}. Charged ${chargedLabel}.`,
  };
}

/** Add one website onto the monthly (or yearly) subscription at that plan's recurring price. */
async function addMonthlyWebsiteCharge(stripe, user, plan, quoted, paymentMethodId) {
  const priceId = await recurringPriceIdForPlan(stripe, plan, quoted);
  const existing = await getUsableStripeSubscription(user);

  if (!existing) {
    const subscription = await stripe.subscriptions.create({
      customer: user.stripeCustomerId,
      items: [{
        price: priceId,
        quantity: 1,
        metadata: { planId: plan.id, paidQuantity: "1" },
      }],
      default_payment_method: paymentMethodId,
      payment_behavior: "error_if_incomplete",
      discounts: quoted.stripeCouponId ? [{ coupon: quoted.stripeCouponId }] : undefined,
      metadata: {
        userId: String(user.id),
        planId: plan.id,
        slotPlanId: plan.id,
        addonId: "site_plus_1",
        kind: "addon",
        billingInterval: quoted.interval,
      },
    });
    const billingUpdate = {
      subscriptionStatus: "active",
      stripeCustomerId: user.stripeCustomerId,
      stripeSubscriptionId: subscription.id,
    };
    if (normalizePlanId(user.planId || "free") === "free") billingUpdate.planId = plan.id;
    await updateUserBilling(user.id, billingUpdate);
    return subscription;
  }

  const items = existing.items?.data || [];
  const match = items.find((item) => (item.price?.id || item.price) === priceId);
  if (match) {
    const nextQty = Number(match.quantity || 1) + 1;
    return stripe.subscriptions.update(existing.id, {
      items: [{
        id: match.id,
        quantity: nextQty,
        metadata: {
          ...(match.metadata || {}),
          planId: plan.id,
          paidQuantity: String(nextQty),
        },
      }],
      proration_behavior: "always_invoice",
      metadata: {
        ...(existing.metadata || {}),
        userId: String(user.id),
      },
    });
  }

  return stripe.subscriptions.update(existing.id, {
    items: [
      ...items.map((item) => ({
        id: item.id,
        metadata: {
          ...(item.metadata || {}),
          planId: item.metadata?.planId || normalizePlanId(user.planId || plan.id),
          paidQuantity: item.metadata?.paidQuantity || String(item.quantity || 1),
        },
      })),
      {
        price: priceId,
        quantity: 1,
        metadata: { planId: plan.id, paidQuantity: "1" },
      },
    ],
    proration_behavior: "always_invoice",
    metadata: {
      ...(existing.metadata || {}),
      userId: String(user.id),
    },
  });
}

/** Add one website on a chosen plan, billed monthly at that plan's price on the saved card. */
export async function buyExtraSiteSlotOnSite(userId, slotPlanId, { billingInterval } = {}) {
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  if (user.role !== "owner") throw new Error("Only owners can add a website");

  const plan = slotPlanId ? getPlan(slotPlanId) : resolveActivePlan(user);
  if (plan.id === "free") return grantFreeWebsite(user, plan);
  if (!isPlanPurchasable(plan.id)) {
    throw new Error(`${plan.name} is not available for self-service purchase. Please contact us.`);
  }
  if (!isStripeConfigured()) throw new Error("Stripe is not configured");
  assertWebsiteRoom(user);

  const quoted = await quoteWebsitePlan(user, plan, billingInterval);
  if (quoted.originalAmount == null || quoted.originalAmount < 0) {
    throw new Error("This plan has no price for that billing period");
  }
  if (!(quoted.finalAmount > 0)) return grantFreeWebsite(user, plan);

  const stripe = getStripe();
  const customerId = user.stripeCustomerId;
  if (!customerId) throw new Error("No Stripe customer on this account");

  const customer = await stripe.customers.retrieve(customerId);
  if (!customer || customer.deleted) throw new Error("Stripe customer not found");

  let pmId = customer.invoice_settings?.default_payment_method;
  pmId = typeof pmId === "string" ? pmId : pmId?.id || null;

  if (!pmId) {
    const cards = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
      limit: 1,
    });
    pmId = cards.data[0]?.id || null;
  }

  if (!pmId) {
    throw new Error("No payment method on file. Add a card first.");
  }

  const { formatRegionAmount } = await import("./plan-price-label");
  const period = quoted.interval === "yearly" ? "year" : "month";
  const priceLabel = formatRegionAmount(quoted.finalAmount, (quoted.currency || "usd").toUpperCase(), {
    per: period,
  });
  const slotLabel = `${plan.name} website · ${priceLabel}`;

  await addMonthlyWebsiteCharge(stripe, user, plan, quoted, pmId);

  const invoice = await createInvoice(userId, {
    addonId: "site_plus_1",
    amountCents: quoted.finalAmount,
    currency: (quoted.currency || BILLING_CURRENCY).toUpperCase(),
    note: slotLabel,
    slotPlanId: plan.id,
  });
  const result = await grantAddonPurchase(invoice.id);

  return {
    user: result.user,
    invoice: result.invoice,
    slotPlanId: plan.id,
    message: `Added a ${plan.name} website at ${priceLabel}. Name it to create it.`,
  };
}

function mapInvoice(row) {
  if (!row) return null;
  const addon = row.addon_id ? getAddon(row.addon_id) : null;
  const plan = getPlan(row.plan_id || DEFAULT_PLAN_ID);
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    number: row.number,
    amountCents: Number(row.amount_cents),
    currency: row.currency || BILLING_CURRENCY,
    status: row.status,
    dueAt: row.due_at,
    paidAt: row.paid_at,
    note: row.note || "",
    planId: plan.id,
    planName: addon ? addon.name : plan.name,
    addonId: addon?.id || null,
    slotPlanId: row.slot_plan_id || null,
    stripeSessionId: row.stripe_session_id || null,
    createdAt: row.created_at,
  };
}
