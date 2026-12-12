import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  ensureStripeOneTimePrice,
  ensureStripeRecurringPrice,
  resetStripeCatalogCache,
} from "../src/lib/stripe-catalog.js";

function mockStripe() {
  const calls = { productsCreate: 0, pricesCreate: 0, pricesArchive: [] };
  const products = new Map();
  const prices = new Map();
  let productSeq = 0;
  let priceSeq = 0;

  const stripe = {
    products: {
      async create(payload) {
        calls.productsCreate += 1;
        const product = {
          id: `prod_${++productSeq}`,
          active: true,
          deleted: false,
          name: payload.name,
          tax_code: payload.tax_code || null,
          metadata: { ...(payload.metadata || {}) },
        };
        products.set(product.id, product);
        return product;
      },
      async retrieve(id) {
        const product = products.get(id);
        if (!product) throw new Error("missing product");
        return product;
      },
      async update(id, payload) {
        const product = products.get(id);
        if (payload.metadata) product.metadata = payload.metadata;
        if (payload.tax_code) product.tax_code = payload.tax_code;
        return product;
      },
      async list() {
        return { data: [...products.values()].filter((product) => product.active), has_more: false };
      },
    },
    prices: {
      async create(payload) {
        calls.pricesCreate += 1;
        const price = {
          id: `price_${++priceSeq}`,
          active: true,
          product: payload.product,
          unit_amount: payload.unit_amount,
          currency: payload.currency,
          recurring: payload.recurring || null,
          metadata: payload.metadata || {},
        };
        prices.set(price.id, price);
        return price;
      },
      async retrieve(id) {
        const price = prices.get(id);
        if (!price) throw new Error("missing price");
        return price;
      },
      async update(id, payload) {
        const price = prices.get(id);
        if (payload.active === false) {
          price.active = false;
          calls.pricesArchive.push(id);
        }
        if (payload.active === true) price.active = true;
        return price;
      },
      async list({ product }) {
        return {
          data: [...prices.values()].filter((price) => price.product === product),
          has_more: false,
        };
      },
    },
  };

  return { stripe, calls, products, prices };
}

describe("Stripe catalog reuse", () => {
  beforeEach(() => {
    resetStripeCatalogCache();
  });

  it("keeps the same product and price when the amount does not change", async () => {
    const { stripe, calls } = mockStripe();
    const first = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "STARTER Plan - First Site (USA)",
      cents: 900,
      currency: "usd",
      interval: "month",
    });
    const second = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "STARTER Plan - First Site (USA)",
      cents: 900,
      currency: "usd",
      interval: "month",
      existingPriceId: first.priceId,
    });

    assert.equal(second.priceId, first.priceId);
    assert.equal(second.productId, first.productId);
    assert.equal(calls.productsCreate, 1);
    assert.equal(calls.pricesCreate, 1);
  });

  it("adds a new price on the same product when the amount changes", async () => {
    const { stripe, calls } = mockStripe();
    const first = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "STARTER Plan - First Site (USA)",
      cents: 800,
      currency: "usd",
      interval: "month",
    });
    const second = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "STARTER Plan - First Site (USA)",
      cents: 900,
      currency: "usd",
      interval: "month",
      existingPriceId: first.priceId,
    });

    assert.notEqual(second.priceId, first.priceId);
    assert.equal(second.productId, first.productId);
    assert.equal(calls.productsCreate, 1);
    assert.equal(calls.pricesCreate, 2);
    assert.deepEqual(calls.pricesArchive, [first.priceId]);
  });

  it("puts a one-time add-on price on a product without archiving the monthly price", async () => {
    const { stripe, calls, prices } = mockStripe();
    const monthly = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "Easy Website — Starter",
      cents: 900,
      currency: "usd",
      interval: "month",
    });
    const extra = await ensureStripeOneTimePrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "Easy Website — Starter",
      cents: 900,
      currency: "usd",
      productPriceId: monthly.priceId,
    });

    assert.equal(extra.productId, monthly.productId);
    assert.notEqual(extra.priceId, monthly.priceId);
    assert.equal(prices.get(monthly.priceId).active, true);
    assert.equal(calls.productsCreate, 1);
    assert.deepEqual(calls.pricesArchive, []);
  });

  it("adds a yearly price to the monthly product instead of creating another product", async () => {
    const { stripe, calls, prices } = mockStripe();
    const monthly = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "STARTER Plan - First Site (USA)",
      cents: 900,
      currency: "usd",
      interval: "month",
    });
    const yearly = await ensureStripeRecurringPrice(stripe, {
      catalogKey: "usa:starter:first_site",
      name: "Easy Website — Starter",
      cents: 9000,
      currency: "usd",
      interval: "year",
      productPriceId: monthly.priceId,
    });

    assert.equal(yearly.productId, monthly.productId);
    assert.equal(prices.get(monthly.priceId).active, true);
    assert.equal(prices.get(yearly.priceId).recurring.interval, "year");
    assert.equal(calls.productsCreate, 1);
    assert.deepEqual(calls.pricesArchive, []);
  });
});
