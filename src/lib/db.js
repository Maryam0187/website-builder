import { Pool } from "pg";
import { promises as fs } from "fs";
import path from "path";
import { nanoid } from "nanoid";

let pool = null;
let schemaReady = null;

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is required. Add a Postgres database (Railway) and set DATABASE_URL.",
    );
  }
  return url;
}

export function getPool() {
  if (!pool) {
    const connectionString = databaseUrl();
    const isLocal =
      connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
    pool = new Pool({
      connectionString,
      ssl:
        process.env.DATABASE_SSL === "false" || isLocal
          ? false
          : { rejectUnauthorized: false },
    });
  }
  return pool;
}

export async function query(text, params = []) {
  await ensureSchema();
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

let billingColumnsReady = null;

/** Additive columns — runs once per process after base schema (covers hot-reload gaps). */
async function ensureBillingColumns() {
  if (billingColumnsReady) return billingColumnsReady;
  billingColumnsReady = getPool()
    .query(
      `
    ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_id TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS current_period_end TIMESTAMPTZ NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS trial_used BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS site_slots INT NOT NULL DEFAULT 1;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS extra_images INT NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS media (
      id            BIGSERIAL PRIMARY KEY,
      user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      site_id       BIGINT NULL REFERENCES sites(id) ON DELETE SET NULL,
      url           TEXT NOT NULL,
      object_key    TEXT NOT NULL,
      bytes         INT NOT NULL,
      content_type  TEXT NOT NULL,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS media_user_created_idx ON media (user_id, created_at DESC);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_pending_secret TEXT NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_ask_life TEXT NOT NULL DEFAULT 'every';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS region_confirmed BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE invoices ADD COLUMN IF NOT EXISTS plan_id TEXT NOT NULL DEFAULT 'domain';
    ALTER TABLE invoices ADD COLUMN IF NOT EXISTS stripe_session_id TEXT NULL;
    ALTER TABLE invoices ADD COLUMN IF NOT EXISTS addon_id TEXT NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS custom_domain TEXT NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS domain_status TEXT NOT NULL DEFAULT 'none';
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS domain_verified_at TIMESTAMPTZ NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS cf_hostname_id TEXT NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS cf_hostname_status TEXT NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS cf_ssl_status TEXT NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS cf_validation_records JSONB NULL;
    ALTER TABLE sites ADD COLUMN IF NOT EXISTS cf_metadata JSONB NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sites_custom_domain_unique
      ON sites (lower(custom_domain))
      WHERE custom_domain IS NOT NULL;
    CREATE TABLE IF NOT EXISTS ads_conversions (
      id                 BIGSERIAL PRIMARY KEY,
      user_id            BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stripe_invoice_id  TEXT UNIQUE NOT NULL,
      payment_intent_id  TEXT NULL,
      subscription_id    TEXT NULL,
      amount_paid        INT NOT NULL,
      value              NUMERIC(12, 2) NOT NULL,
      currency           TEXT NOT NULL,
      billing_interval   TEXT NOT NULL DEFAULT 'monthly',
      billing_reason     TEXT NOT NULL DEFAULT 'subscription_create',
      sent_at            TIMESTAMPTZ NULL,
      created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_ads_conversions_user_id ON ads_conversions(user_id);
    CREATE INDEX IF NOT EXISTS idx_ads_conversions_payment_intent ON ads_conversions(payment_intent_id);
    CREATE INDEX IF NOT EXISTS idx_ads_conversions_subscription ON ads_conversions(subscription_id);
  `,
    )
    .catch((error) => {
      billingColumnsReady = null;
      throw error;
    });
  return billingColumnsReady;
}

/** Safety net if migrate wasn't run; source of truth is src/lib/schema.sql */
export async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sqlPath = path.join(process.cwd(), "src/lib/schema.sql");
      const sql = await fs.readFile(sqlPath, "utf8");
      await getPool().query(sql);
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
  await ensureBillingColumns();
}

/** Random token for cookies / chat links (not a DB primary key). */
export function token(prefix = "") {
  return prefix ? `${prefix}_${nanoid(16)}` : nanoid(24);
}

export function toInt(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
