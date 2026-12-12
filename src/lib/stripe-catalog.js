/**
 * One Stripe Product per catalog key.
 * A new Price is created only when the amount, currency, or interval changes.
 * Checkout price_data.product_data is not used, because Stripe turns each call into a new product.
 */

const SAAS_TAX_CODE = "txcd_10103001";

const productIdsByKey = new Map();

export function resetStripeCatalogCache() {
  productIdsByKey.clear();
}

function priceMatches(price, { cents, currency, interval, recurring }) {
  if (!price || price.unit_amount !== cents || price.currency !== currency) return false;
  if (recurring) return price.recurring?.interval === interval;
  return !price.recurring;
}

async function archivePrice(stripe, priceId, nextId) {
  if (!priceId || priceId === nextId) return;
  try {
    await stripe.prices.update(priceId, { active: false });
  } catch (error) {
    console.error("Could not archive Stripe price:", error);
  }
}

async function stampProduct(stripe, productOrId, catalogKey) {
  const product = typeof productOrId === "string"
    ? await stripe.products.retrieve(productOrId)
    : productOrId;
  if (!product?.id || product.deleted) return product;
  productIdsByKey.set(catalogKey, product.id);
  const needsKey = product.metadata?.catalogKey !== catalogKey;
  const needsTax = product.tax_code !== SAAS_TAX_CODE;
  if (!needsKey && !needsTax) return product;
  const metadata = { ...(product.metadata || {}), catalogKey };
  try {
    await stripe.products.update(product.id, { tax_code: SAAS_TAX_CODE, metadata });
  } catch (error) {
    try {
      await stripe.products.update(product.id, { metadata });
    } catch (metadataError) {
      console.error("Could not update Stripe product:", metadataError.message || error.message);
    }
  }
  return product;
}

async function findProduct(stripe, catalogKey) {
  const cachedId = productIdsByKey.get(catalogKey);
  if (cachedId) {
    try {
      const cached = await stripe.products.retrieve(cachedId);
      if (cached && !cached.deleted && cached.active !== false) return cached;
    } catch {
      productIdsByKey.delete(catalogKey);
    }
  }

  let startingAfter;
  for (let page = 0; page < 10; page += 1) {
    const list = await stripe.products.list({
      active: true,
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    const hit = list.data.find((product) => product.metadata?.catalogKey === catalogKey);
    if (hit) {
      productIdsByKey.set(catalogKey, hit.id);
      return hit;
    }
    if (!list.has_more || !list.data.length) break;
    startingAfter = list.data[list.data.length - 1].id;
  }
  return null;
}

async function createProduct(stripe, { catalogKey, name, description, metadata }) {
  const payload = {
    name,
    metadata: { ...(metadata || {}), catalogKey },
    tax_code: SAAS_TAX_CODE,
  };
  if (description) payload.description = description;
  try {
    return await stripe.products.create(payload);
  } catch (error) {
    delete payload.tax_code;
    console.error("Stripe product tax code was skipped:", error.message);
    return stripe.products.create(payload);
  }
}

async function findOrCreateProduct(stripe, spec) {
  const existing = await findProduct(stripe, spec.catalogKey);
  if (existing) return stampProduct(stripe, existing, spec.catalogKey);
  const created = await createProduct(stripe, spec);
  productIdsByKey.set(spec.catalogKey, created.id);
  return created;
}

async function findPrice(stripe, productId, spec) {
  let startingAfter;
  for (let page = 0; page < 5; page += 1) {
    const list = await stripe.prices.list({
      product: productId,
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    const hit = list.data.find((price) => priceMatches(price, spec));
    if (hit) {
      if (!hit.active) await stripe.prices.update(hit.id, { active: true });
      return hit;
    }
    if (!list.has_more || !list.data.length) break;
    startingAfter = list.data[list.data.length - 1].id;
  }
  return null;
}

async function ensurePrice(stripe, { catalogKey, name, description, cents, currency, interval, existingPriceId, productPriceId, metadata, recurring }) {
  const amount = Number(cents);
  const unitCurrency = String(currency || "usd").toLowerCase();
  if (!(amount > 0)) {
    await archivePrice(stripe, existingPriceId, null);
    return { priceId: null, productId: null, created: false };
  }

  const spec = { cents: amount, currency: unitCurrency, interval, recurring };
  let productId = null;

  // productPriceId only locates the product. existingPriceId is the price this call may replace.
  const anchorId = existingPriceId || productPriceId || null;
  if (anchorId) {
    try {
      const existing = await stripe.prices.retrieve(anchorId);
      productId = typeof existing.product === "string" ? existing.product : existing.product?.id || null;
      if (existingPriceId && anchorId === existingPriceId && priceMatches(existing, spec)) {
        if (!existing.active) await stripe.prices.update(existing.id, { active: true });
        if (productId) {
          productIdsByKey.set(catalogKey, productId);
          await stampProduct(stripe, productId, catalogKey);
        }
        return { priceId: existing.id, productId, created: false };
      }
    } catch (error) {
      console.error("Could not reuse Stripe price:", error.message);
    }
  }

  let product = null;
  if (productId) {
    try {
      product = await stampProduct(stripe, productId, catalogKey);
    } catch (error) {
      console.error("Could not reuse Stripe product:", error.message);
    }
  }
  if (!product?.id) {
    product = await findOrCreateProduct(stripe, { catalogKey, name, description, metadata });
  }
  productId = product.id;

  const matched = await findPrice(stripe, productId, spec);
  if (matched) {
    await archivePrice(stripe, existingPriceId, matched.id);
    return { priceId: matched.id, productId, created: false };
  }

  const price = await stripe.prices.create({
    currency: unitCurrency,
    unit_amount: amount,
    ...(recurring ? { recurring: { interval } } : {}),
    product: productId,
    metadata: { ...(metadata || {}), catalogKey },
  });
  await archivePrice(stripe, existingPriceId, price.id);
  return { priceId: price.id, productId, created: true };
}

export function ensureStripeRecurringPrice(stripe, options) {
  const interval = options.interval === "year" || options.interval === "yearly" ? "year" : "month";
  return ensurePrice(stripe, { ...options, interval, recurring: true });
}

export function ensureStripeOneTimePrice(stripe, options) {
  return ensurePrice(stripe, { ...options, interval: null, recurring: false });
}

/**
 * Reuse the plan's Stripe Price. Persist a new id when the amount changed
 * or no id was stored yet.
 */
export async function resolveRecurringPlanPrice(stripe, {
  region = "usa",
  planId,
  planName,
  description,
  cents,
  currency = "usd",
  interval,
  existingPriceId = null,
  productPriceId = null,
  type = "first_site",
}) {
  const stripeInterval = interval === "year" || interval === "yearly" ? "year" : "month";
  const siteLabel = type === "extra_site" ? "Additional Site" : "First Site";
  const result = await ensureStripeRecurringPrice(stripe, {
    catalogKey: `${region}:${planId}:${type}`,
    name: planName
      ? `Easy Website — ${planName}`
      : `${String(planId).toUpperCase()} Plan - ${siteLabel} (${String(region).toUpperCase()})`,
    description,
    cents,
    currency,
    interval: stripeInterval,
    existingPriceId,
    productPriceId: existingPriceId ? null : productPriceId,
    metadata: { region, planId, type },
  });
  if (result.priceId && result.priceId !== existingPriceId) {
    try {
      const { saveStripePriceId } = await import("./pricing-cache.js");
      await saveStripePriceId({
        region,
        planId,
        type,
        interval: stripeInterval,
        priceId: result.priceId,
      });
    } catch (error) {
      console.error("Could not store Stripe price id:", error);
    }
  }
  return result.priceId;
}
