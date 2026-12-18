import { nanoid, customAlphabet } from "nanoid";
import { query, token, toInt, withTransaction } from "./db";
import {
  addPageToContent,
  applyTemplateToContent,
  createDefaultSiteContent,
  normalizeSiteContent,
  setLayoutOnContent,
  slugify,
} from "./site-defaults";
import { hashPassword } from "./auth";
import { BOT_STEPS, getOnboardingPrompt, labelForOption } from "./chat-onboarding";
import { getTemplate, resolveTemplateId } from "./templates";
import {
  isReservedSubdomain,
  normalizeSubdomain,
  publicUrlForSubdomain,
} from "./site-host";
import { withCartAddonGate } from "./cart-addon";
import { mediaConfig, repairMediaUrls } from "./media-storage";

export const MAX_SITE_VERSIONS = 5;

const generateLabel = customAlphabet("abcdefghijklmnopqrstuvwxyz0123456789", 8);

function generateRandomSubdomain() {
  return generateLabel();
}

/** Temporary owner password — hashed in DB; plaintext returned once for the signup email. */
export function generateOwnerPassword() {
  return `EW-${nanoid(10)}`;
}

export async function emailAlreadyRegistered(email) {
  const normalized = String(email || "").toLowerCase().trim();
  if (!normalized) return false;
  const { rows } = await query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [normalized]);
  return rows.length > 0;
}

function mapConversation(row) {
  if (!row) return null;
  const botStep = row.bot_step || (row.bot_onboarded ? BOT_STEPS.DONE : BOT_STEPS.NONE);
  const botAnswers =
    row.bot_answers && typeof row.bot_answers === "object" && !Array.isArray(row.bot_answers)
      ? row.bot_answers
      : {};
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    websiteName: row.website_name || "",
    phone: row.phone || "",
    businessType: row.business_type || "",
    accessToken: row.access_token,
    emailVerified: Boolean(row.email_verified),
    emailVerifiedAt: row.email_verified_at || null,
    siteId: row.site_id == null ? null : Number(row.site_id),
    botOnboarded: Boolean(row.bot_onboarded) || botStep === BOT_STEPS.DONE,
    botStep,
    botAnswers,
    status: row.status,
    region: row.region || 'usa',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseBotAnswers(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return { ...value };
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function mapMessage(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    conversationId: Number(row.conversation_id),
    sender: row.sender,
    body: row.body,
    images: Array.isArray(row.images) ? row.images : row.images || [],
    system: Boolean(row.system),
    readByAdmin: Boolean(row.read_by_admin),
    createdAt: row.created_at,
  };
}

function mapSite(row) {
  if (!row) return null;
  const content =
    typeof row.content === "string" ? JSON.parse(row.content) : row.content || {};
  
  // Parse Cloudflare validation records if present
  let cfValidationRecords = null;
  if (row.cf_validation_records) {
    try {
      cfValidationRecords = typeof row.cf_validation_records === "string"
        ? JSON.parse(row.cf_validation_records)
        : row.cf_validation_records;
    } catch (e) {
      console.warn("Failed to parse cf_validation_records for site", row.id);
    }
  }
  
  return {
    id: Number(row.id),
    slug: row.slug,
    subdomain: row.subdomain || null,
    customDomain: row.custom_domain || null,
    domainStatus: row.domain_status || "none",
    domainVerifiedAt: row.domain_verified_at || null,
    cfHostnameId: row.cf_hostname_id || null,
    cfHostnameStatus: row.cf_hostname_status || null,
    cfSslStatus: row.cf_ssl_status || null,
    cfValidationRecords,
    conversationId: row.conversation_id == null ? null : Number(row.conversation_id),
    ownerId: row.owner_id == null ? null : Number(row.owner_id),
    status: row.status,
    planId: row.plan_id || "free",
    stripeSubscriptionItemId: row.stripe_subscription_item_id || null,
    content: repairMediaUrls(normalizeSiteContent(content), mediaConfig()),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function withNormalizedContent(site) {
  return site;
}

export async function listConversations() {
  const { rows } = await query(
    `SELECT
       c.*,
       COUNT(m.id)::int AS message_count,
       COUNT(m.id) FILTER (
         WHERE m.read_by_admin = false AND m.sender IN ('guest', 'owner')
       )::int AS unread_for_admin,
       (
         SELECT json_build_object(
           'id', lm.id,
           'conversationId', lm.conversation_id,
           'sender', lm.sender,
           'body', lm.body,
           'images', lm.images,
           'system', lm.system,
           'readByAdmin', lm.read_by_admin,
           'createdAt', lm.created_at
         )
         FROM messages lm
         WHERE lm.conversation_id = c.id
         ORDER BY lm.created_at DESC
         LIMIT 1
       ) AS last_message
     FROM conversations c
     LEFT JOIN messages m ON m.conversation_id = c.id
     GROUP BY c.id
     ORDER BY c.updated_at DESC`,
  );

  return rows.map((row) => ({
    ...mapConversation(row),
    messageCount: row.message_count || 0,
    lastMessage: row.last_message || null,
    unreadForAdmin: row.unread_for_admin || 0,
  }));
}

export async function getConversation(conversationId) {
  const id = toInt(conversationId);
  if (id == null) return null;

  const convRes = await query(`SELECT * FROM conversations WHERE id = $1`, [id]);
  const conversation = mapConversation(convRes.rows[0]);
  if (!conversation) return null;

  const msgRes = await query(
    `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
    [id],
  );

  return {
    conversation,
    messages: msgRes.rows.map(mapMessage),
  };
}

export async function getConversationByToken(accessToken) {
  const { rows } = await query(`SELECT * FROM conversations WHERE access_token = $1`, [
    accessToken,
  ]);
  const conversation = mapConversation(rows[0]);
  if (!conversation) return null;

  const msgRes = await query(
    `SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
    [conversation.id],
  );

  return {
    conversation,
    messages: msgRes.rows.map(mapMessage),
  };
}

export async function getConversationByEmail(email) {
  const normalizedEmail = String(email || "").toLowerCase().trim();
  if (!normalizedEmail) return null;
  const { rows } = await query(
    `SELECT * FROM conversations WHERE lower(email) = lower($1) LIMIT 1`,
    [normalizedEmail],
  );
  return mapConversation(rows[0]);
}

/**
 * Logged-in owner support chat: reuse the signup conversation by email/site,
 * or create one so Profile → Plan → Contact us can open chat immediately.
 */
export async function ensureOwnerConversation(user) {
  if (!user || user.role !== "owner") {
    throw new Error("Owner account required");
  }
  const email = String(user.email || "").toLowerCase().trim();
  if (!email) throw new Error("Owner email is required");

  const sites = await listSitesByOwner(user.id);
  const primarySite =
    sites.find((s) => toInt(s.id) === toInt(user.siteId)) || sites[0] || null;
  const brandName =
    primarySite?.content?.brand?.name || user.name || "My website";

  let conversation = await getConversationByEmail(email);

  if (!conversation && primarySite?.conversationId) {
    const linked = await getConversation(primarySite.conversationId);
    conversation = linked?.conversation || null;
  }

  if (!conversation) {
    const accessToken = token();
    const convRes = await query(
      `INSERT INTO conversations
        (name, email, website_name, phone, business_type, access_token,
         email_verified, email_verified_at, bot_onboarded, bot_step, status, site_id)
       VALUES ($1, $2, $3, '', '', $4, true, now(), true, $5, 'open', $6)
       RETURNING *`,
      [
        user.name || brandName,
        email,
        brandName,
        accessToken,
        BOT_STEPS.DONE,
        primarySite?.id ?? null,
      ],
    );
    conversation = mapConversation(convRes.rows[0]);
    await addMessage({
      conversationId: conversation.id,
      sender: "bot",
      body: `Hi${user.name ? ` ${user.name}` : ""} — ask us about custom services, extra sites, or anything not listed on your plan. We’ll reply here.`,
      system: false,
    });
    if (primarySite && !primarySite.conversationId) {
      await query(
        `UPDATE sites SET conversation_id = $2, updated_at = now() WHERE id = $1`,
        [primarySite.id, conversation.id],
      );
    }
  } else if (primarySite && conversation.siteId == null) {
    await query(
      `UPDATE conversations SET site_id = $2, updated_at = now() WHERE id = $1`,
      [conversation.id, primarySite.id],
    );
    if (!primarySite.conversationId) {
      await query(
        `UPDATE sites SET conversation_id = $2, updated_at = now() WHERE id = $1`,
        [primarySite.id, conversation.id],
      );
    }
  }

  return getConversation(conversation.id);
}

/** Whether an owner may read/write this conversation (email or owned site). */
export async function ownerCanAccessConversation(user, conversation) {
  if (!user || user.role !== "owner" || !conversation) return false;
  const email = String(user.email || "").toLowerCase().trim();
  const convEmail = String(conversation.email || "").toLowerCase().trim();
  if (email && convEmail && email === convEmail) return true;
  if (toInt(conversation.siteId) != null) {
    const sites = await listSitesByOwner(user.id);
    if (sites.some((s) => toInt(s.id) === toInt(conversation.siteId))) return true;
  }
  if (toInt(user.siteId) != null && toInt(conversation.siteId) === toInt(user.siteId)) {
    return true;
  }
  return false;
}

/**
 * One chat per email. If email exists, append message and return existing token.
 * If new, create conversation.
 */
export async function createOrContinueConversation({
  name,
  email,
  websiteName,
  phone,
  businessType,
  message,
  images = [],
}) {
  const normalizedEmail = String(email || "").toLowerCase().trim();
  const siteName = String(websiteName || "").trim();
  const existing = await getConversationByEmail(normalizedEmail);

  if (existing) {
    await addMessage({
      conversationId: existing.id,
      sender: "guest",
      body: message,
      images,
    });
    // Refresh profile fields on the existing conversation
    await query(
      `UPDATE conversations
       SET name = COALESCE(NULLIF($2, ''), name),
           website_name = COALESCE(NULLIF($3, ''), website_name),
           phone = COALESCE(NULLIF($4, ''), phone),
           business_type = COALESCE(NULLIF($5, ''), business_type),
           updated_at = now()
       WHERE id = $1`,
      [existing.id, name, siteName, phone || "", businessType || ""],
    );
    return {
      conversationId: existing.id,
      accessToken: existing.accessToken,
      email: normalizedEmail,
      websiteName: siteName || existing.websiteName,
      existing: true,
    };
  }

  return createConversation({
    name,
    email: normalizedEmail,
    websiteName: siteName,
    phone,
    businessType,
    message,
    images,
  });
}

export async function createConversation({
  name,
  email,
  websiteName,
  phone,
  businessType,
  message,
  images = [],
}) {
  const normalizedEmail = String(email || "").toLowerCase().trim();
  const siteName = String(websiteName || "").trim();
  const accessToken = token("tok");

  return withTransaction(async (client) => {
    const existing = await client.query(
      `SELECT id FROM conversations WHERE lower(email) = lower($1) LIMIT 1`,
      [normalizedEmail],
    );
    if (existing.rows.length) {
      throw new Error("This email already has a conversation. Use the chat link from your email.");
    }

    const convRes = await client.query(
      `INSERT INTO conversations
        (name, email, website_name, phone, business_type, access_token, email_verified, status)
       VALUES ($1, $2, $3, $4, $5, $6, false, 'open')
       RETURNING *`,
      [name, normalizedEmail, siteName, phone || "", businessType || "", accessToken],
    );
    const conversation = mapConversation(convRes.rows[0]);

    await client.query(
      `INSERT INTO messages (conversation_id, sender, body, images, system, read_by_admin)
       VALUES ($1, 'guest', $2, $3::jsonb, false, false)`,
      [conversation.id, message, JSON.stringify(images || [])],
    );

    return {
      conversationId: conversation.id,
      accessToken,
      email: normalizedEmail,
      websiteName: siteName,
      existing: false,
    };
  });
}

export async function markConversationEmailVerified(accessToken) {
  const { rowCount } = await query(
    `UPDATE conversations
     SET email_verified = true,
         email_verified_at = COALESCE(email_verified_at, now()),
         updated_at = now()
     WHERE access_token = $1 AND email_verified = false`,
    [accessToken],
  );
  return rowCount > 0;
}

export async function addMessage({ conversationId, sender, body, images = [], system = false }) {
  const id = toInt(conversationId);
  if (id == null) throw new Error("Conversation not found");

  return withTransaction(async (client) => {
    const exists = await client.query(`SELECT id FROM conversations WHERE id = $1`, [id]);
    if (!exists.rows.length) throw new Error("Conversation not found");

    const msgRes = await client.query(
      `INSERT INTO messages (conversation_id, sender, body, images, system, read_by_admin)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)
       RETURNING *`,
      [
        id,
        sender,
        body,
        JSON.stringify(images || []),
        Boolean(system),
        sender === "admin" || sender === "bot",
      ],
    );

    await client.query(`UPDATE conversations SET updated_at = now() WHERE id = $1`, [id]);
    return mapMessage(msgRes.rows[0]);
  });
}

async function finishBotOnboardingAndCreateDraft(conversation) {
  const siteName = conversation.websiteName || "your business";
  const answers = parseBotAnswers(conversation.botAnswers);
  // Local + niche templates are one-page by default (extra sections stay in the navbar)
  const layout = "one-page";
  const businessType = answers.businessType || conversation.businessType || "";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  await query(
    `UPDATE conversations
     SET business_type = COALESCE(NULLIF($2, ''), business_type),
         bot_step = $3,
         bot_onboarded = true,
         updated_at = now()
     WHERE id = $1`,
    [conversation.id, businessType, BOT_STEPS.DONE],
  );

  if (conversation.siteId || !conversation.email) {
    await addMessage({
      conversationId: conversation.id,
      sender: "bot",
      body: "Thanks — I’ve saved your answers. Our team can use them if you need design changes.",
      system: true,
    });
    return getConversationByToken(conversation.accessToken);
  }

  try {
    const template = resolveTemplateId(businessType || answers.businessType || "other");
    const templateLabel = getTemplate(template).label;
    const ownerPassword = generateOwnerPassword();
    const draft = await createDraftFromConversation({
      conversationId: conversation.id,
      brandName: siteName,
      ownerEmail: conversation.email,
      ownerPassword,
      address: "",
      layout,
      template,
      businessType,
    });

    const layoutLabel = layout === "one-page" ? "one-page (scroll)" : "multi-page";
    await addMessage({
      conversationId: conversation.id,
      sender: "bot",
      body: [
        `Thanks! I’ve created your sample website draft for “${siteName}”.`,
        `Template: ${templateLabel} · Layout: ${layoutLabel}`,
        ``,
        `Login: ${appUrl}/login`,
        `Email: ${draft.ownerEmail}`,
        `Temporary password: ${draft.ownerPassword}`,
        ``,
        `On first login you’ll choose a new password.`,
        ``,
        `Preview: ${appUrl}/site/${draft.slug}`,
        `Edit: ${appUrl}/edit`,
        ``,
        `You can switch templates anytime in the editor.`,
        `Change text and photos yourself. Message us here if you want cart/checkout or a custom design.`,
      ].join("\n"),
      system: true,
    });
  } catch (error) {
    await addMessage({
      conversationId: conversation.id,
      sender: "bot",
      body: [
        `I couldn’t create your sample draft automatically (${error.message || "error"}).`,
        `Our team will set it up for you in this chat shortly.`,
      ].join("\n"),
      system: true,
    });
  }

  return getConversationByToken(conversation.accessToken);
}

/**
 * First open of chat link. If they already picked a business type on the homepage,
 * create the draft immediately. Older chats that never picked one still get the quiz.
 */
export async function startChatBotOnboarding(accessToken) {
  const data = await getConversationByToken(accessToken);
  if (!data) return null;

  const { conversation } = data;
  if (conversation.botStep === BOT_STEPS.DONE || conversation.botOnboarded) {
    return {
      ...data,
      onboarding: null,
    };
  }

  const presetType = String(conversation.businessType || "").trim();
  const stillChoosing =
    conversation.botStep === BOT_STEPS.NONE || conversation.botStep === BOT_STEPS.BUSINESS_TYPE;
  if (presetType && stillChoosing && !conversation.siteId) {
    const previous = parseBotAnswers(conversation.botAnswers);
    const answers = {
      ...previous,
      businessType: presetType,
      layout: "one-page",
      style: previous.style || "none",
    };
    const claimed = await query(
      `UPDATE conversations
       SET bot_step = $2, updated_at = now()
       WHERE id = $1 AND bot_step = $3 AND bot_onboarded = false AND site_id IS NULL
       RETURNING id`,
      [conversation.id, BOT_STEPS.DONE, conversation.botStep],
    );
    if (claimed.rows.length) {
      const finished = await finishBotOnboardingAndCreateDraft({
        ...conversation,
        botAnswers: answers,
        businessType: presetType,
        accessToken,
      });
      return { ...(finished || data), onboarding: null };
    }
    const raced = await getConversationByToken(accessToken);
    return { ...(raced || data), onboarding: null };
  }

  if (conversation.botStep === BOT_STEPS.NONE) {
    const claimed = await query(
      `UPDATE conversations
       SET bot_step = $2, updated_at = now()
       WHERE id = $1 AND bot_step = $3
       RETURNING id`,
      [conversation.id, BOT_STEPS.BUSINESS_TYPE, BOT_STEPS.NONE],
    );

    if (claimed.rows.length) {
      const siteName = conversation.websiteName || "your business";
      const guestName = conversation.name || "there";
      await addMessage({
        conversationId: conversation.id,
        sender: "bot",
        body: [
          `Hi ${guestName}! I'm the Easy Website assistant.`,
          ``,
          `Thanks for starting a site for “${siteName}”.`,
          `Tap an option below for a few quick questions — then I’ll create your sample draft with a login password.`,
        ].join("\n"),
        system: true,
      });
    }
  }

  const refreshed = await getConversationByToken(accessToken);
  const step = refreshed.conversation.botStep;
  return {
    ...refreshed,
    onboarding: getOnboardingPrompt(step),
  };
}

/** Guest taps an onboarding option (or submits phone). */
export async function answerChatBotOnboarding(accessToken, { value, text } = {}) {
  const data = await getConversationByToken(accessToken);
  if (!data) throw new Error("Conversation not found");

  const { conversation } = data;
  const step = conversation.botStep;
  if (step === BOT_STEPS.DONE || conversation.botOnboarded) {
    return { ...data, onboarding: null };
  }
  if (step === BOT_STEPS.NONE) {
    throw new Error("Open the chat link again to start the assistant.");
  }

  const answers = parseBotAnswers(conversation.botAnswers);
  let nextStep = step;
  let guestLine = "";
  let botLine = "";

  if (step === BOT_STEPS.BUSINESS_TYPE) {
    const choice = String(value || "").trim();
    const prompt = getOnboardingPrompt(BOT_STEPS.BUSINESS_TYPE);
    if (!prompt.options.some((o) => o.value === choice)) {
      throw new Error("Pick one of the business type options.");
    }
    answers.businessType = choice;
    answers.layout = "one-page";
    guestLine = labelForOption(BOT_STEPS.BUSINESS_TYPE, choice);
    botLine =
      "Got it. Your site will be one scrolling page (Home, About, and more in the menu). Need another section later? Message us and we’ll add it to your navbar. Next: style preference.";
    nextStep = BOT_STEPS.STYLE;
  } else if (step === BOT_STEPS.LAYOUT || step === BOT_STEPS.LAYOUT_HELP) {
    const choice = String(value || "").trim();
    if (choice === "explain" && step === BOT_STEPS.LAYOUT) {
      guestLine = "I’m not sure — explain the difference";
      botLine = getOnboardingPrompt(BOT_STEPS.LAYOUT_HELP).explanation;
      nextStep = BOT_STEPS.LAYOUT_HELP;
    } else if (choice === "one-page" || choice === "multi-page") {
      answers.layout = choice;
      guestLine = labelForOption(
        step === BOT_STEPS.LAYOUT_HELP ? BOT_STEPS.LAYOUT_HELP : BOT_STEPS.LAYOUT,
        choice,
      );
      botLine =
        choice === "one-page"
          ? "One page it is — everything scrolls on a single page. Next: style preference."
          : "Multiple pages it is — Home, About, and Contact as separate pages. Next: style preference.";
      nextStep = BOT_STEPS.STYLE;
    } else {
      throw new Error("Pick one page, multiple pages, or ask for an explanation.");
    }
  } else if (step === BOT_STEPS.PHONE) {
    // Legacy chats that still have the phone step — skip and continue
    answers.phone = "";
    guestLine = "Skip phone";
    botLine = "We’ll use email contact on your site. Last question — style preference.";
    nextStep = BOT_STEPS.STYLE;
  } else if (step === BOT_STEPS.STYLE) {
    const choice = String(value || "").trim();
    const prompt = getOnboardingPrompt(BOT_STEPS.STYLE);
    if (!prompt.options.some((o) => o.value === choice)) {
      throw new Error("Pick a style option.");
    }
    answers.style = choice;
    guestLine = labelForOption(BOT_STEPS.STYLE, choice);
    botLine = "Perfect — creating your sample draft now…";
    nextStep = BOT_STEPS.DONE;
  } else {
    throw new Error("Unknown onboarding step.");
  }

  await addMessage({
    conversationId: conversation.id,
    sender: "guest",
    body: guestLine,
  });

  if (botLine) {
    await addMessage({
      conversationId: conversation.id,
      sender: "bot",
      body: botLine,
      system: true,
    });
  }

  if (nextStep === BOT_STEPS.DONE) {
    await query(
      `UPDATE conversations SET bot_answers = $2::jsonb, updated_at = now() WHERE id = $1`,
      [conversation.id, JSON.stringify(answers)],
    );
    const latest = await getConversationByToken(accessToken);
    const finished = await finishBotOnboardingAndCreateDraft({
      ...latest.conversation,
      botAnswers: answers,
      accessToken,
    });
    return { ...finished, onboarding: null };
  }

  await query(
    `UPDATE conversations
     SET bot_answers = $2::jsonb,
         bot_step = $3,
         updated_at = now()
     WHERE id = $1`,
    [conversation.id, JSON.stringify(answers), nextStep],
  );

  const refreshed = await getConversationByToken(accessToken);
  return {
    ...refreshed,
    onboarding: getOnboardingPrompt(nextStep),
  };
}

export async function markConversationRead(conversationId) {
  const id = toInt(conversationId);
  if (id == null) return;
  await query(`UPDATE messages SET read_by_admin = true WHERE conversation_id = $1`, [id]);
}

export async function getSiteById(siteId) {
  const id = toInt(siteId);
  if (id == null) return null;
  const { rows } = await query(`SELECT * FROM sites WHERE id = $1`, [id]);
  return withCartAddonGate(withNormalizedContent(mapSite(rows[0])));
}

export async function getSiteBySlug(slug) {
  const { rows } = await query(`SELECT * FROM sites WHERE slug = $1`, [slug]);
  return withCartAddonGate(withNormalizedContent(mapSite(rows[0])));
}

export async function getSiteBySubdomain(subdomain) {
  const label = normalizeSubdomain(subdomain);
  if (!label) return null;
  const { rows } = await query(
    `SELECT * FROM sites WHERE lower(subdomain) = lower($1) LIMIT 1`,
    [label],
  );
  return withCartAddonGate(withNormalizedContent(mapSite(rows[0])));
}

/**
 * Ensure a Technonaire subdomain exists for hosting.
 * - Starter plan: assigns a random subdomain if none exists
 * - Custom plan: site should already have a chosen subdomain; if missing, assigns random as fallback
 * Keeps an existing subdomain stable across take-offline / go-live.
 */
export async function ensureSiteSubdomain(siteId) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");

  const existing = await getSiteById(id);
  if (!existing) throw new Error("Site not found");
  if (existing.subdomain) return existing;

  // Custom plan users should have chosen their subdomain already
  // But if missing, we'll assign a random one as fallback for Starter compatibility
  for (let attempt = 0; attempt < 12; attempt++) {
    const label = generateRandomSubdomain();
    if (isReservedSubdomain(label)) continue;
    try {
      const { rowCount } = await query(
        `UPDATE sites
         SET subdomain = $2, updated_at = now()
         WHERE id = $1 AND subdomain IS NULL`,
        [id, label],
      );
      if (rowCount) return getSiteById(id);
      const raced = await getSiteById(id);
      if (raced?.subdomain) return raced;
    } catch (err) {
      // Unique violation — try another label
      if (err?.code === "23505") continue;
      throw err;
    }
  }
  throw new Error("Could not assign a Technonaire address. Try again.");
}

export function sitePublicUrl(site) {
  // Domain plan: use custom domain if verified
  if (site?.customDomain && site?.domainStatus === "verified") {
    return `https://${site.customDomain}`;
  }
  // Custom/Starter plan: use Technonaire subdomain
  if (site?.subdomain) {
    return publicUrlForSubdomain(site.subdomain);
  }
  return null;
}

function mapSiteVersion(row) {
  if (!row) return null;
  const content =
    typeof row.content === "string" ? JSON.parse(row.content) : row.content || {};
  return {
    id: Number(row.id),
    siteId: Number(row.site_id),
    label: row.label || "",
    content: repairMediaUrls(normalizeSiteContent(content), mediaConfig()),
    createdBy: row.created_by == null ? null : Number(row.created_by),
    createdAt: row.created_at,
  };
}

export async function listSiteVersions(siteId, { limit = MAX_SITE_VERSIONS } = {}) {
  const id = toInt(siteId);
  if (id == null) return [];
  const { rows } = await query(
    `SELECT id, site_id, label, created_by, created_at
     FROM site_versions
     WHERE site_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2`,
    [id, Math.max(1, Math.min(MAX_SITE_VERSIONS, Number(limit) || MAX_SITE_VERSIONS))],
  );
  return rows.map((row) => mapSiteVersion({ ...row, content: {} }));
}

export async function getSiteVersionById(versionId) {
  const id = toInt(versionId);
  if (id == null) return null;
  const { rows } = await query(`SELECT * FROM site_versions WHERE id = $1`, [id]);
  return mapSiteVersion(rows[0]);
}

export async function createSiteVersion(siteId, { label = "", createdBy = null } = {}) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");
  const site = await getSiteById(id);
  if (!site) throw new Error("Site not found");

  const { rows } = await query(
    `INSERT INTO site_versions (site_id, content, label, created_by)
     VALUES ($1, $2::jsonb, $3, $4)
     RETURNING *`,
    [
      id,
      JSON.stringify(site.content || {}),
      String(label || "").trim().slice(0, 120) || "Snapshot",
      toInt(createdBy),
    ],
  );

  await query(
    `DELETE FROM site_versions
     WHERE site_id = $1
       AND id NOT IN (
         SELECT id FROM site_versions
         WHERE site_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT $2
       )`,
    [id, MAX_SITE_VERSIONS],
  );

  return mapSiteVersion(rows[0]);
}

export async function renameSiteVersion(siteId, versionId, label) {
  const id = toInt(siteId);
  const vid = toInt(versionId);
  if (id == null || vid == null) throw new Error("Version not found");
  const nextLabel = String(label || "").trim().slice(0, 120);
  if (!nextLabel) throw new Error("Version name is required");

  const { rows } = await query(
    `UPDATE site_versions
     SET label = $3
     WHERE id = $1 AND site_id = $2
     RETURNING id, site_id, label, created_by, created_at`,
    [vid, id, nextLabel],
  );
  if (!rows[0]) throw new Error("Version not found");
  return mapSiteVersion({ ...rows[0], content: {} });
}

export async function deleteSiteVersion(siteId, versionId) {
  const id = toInt(siteId);
  const vid = toInt(versionId);
  if (id == null || vid == null) throw new Error("Version not found");

  const { rowCount } = await query(
    `DELETE FROM site_versions WHERE id = $1 AND site_id = $2`,
    [vid, id],
  );
  if (!rowCount) throw new Error("Version not found");
  return { ok: true };
}

export async function restoreSiteVersion(siteId, versionId, { createdBy = null } = {}) {
  const id = toInt(siteId);
  const vid = toInt(versionId);
  if (id == null || vid == null) throw new Error("Version not found");

  const version = await getSiteVersionById(vid);
  if (!version || version.siteId !== id) throw new Error("Version not found");

  await createSiteVersion(id, {
    label: "Before restore",
    createdBy,
  });

  const updated = await updateSiteContent(id, version.content);
  return { site: updated, restoredFrom: version };
}

export async function updateSiteContent(siteId, content) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");
  const normalized = normalizeSiteContent(content);
  const { rowCount } = await query(
    `UPDATE sites SET content = $2::jsonb, updated_at = now() WHERE id = $1`,
    [id, JSON.stringify(normalized)],
  );
  if (!rowCount) throw new Error("Site not found");
  return getSiteById(id);
}

export async function addSitePage(siteId, { type, label, pageId } = {}) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");

  const site = await getSiteById(id);
  if (!site) throw new Error("Site not found");

  const nextContent = addPageToContent(site.content, { type, label, pageId });
  await query(`UPDATE sites SET content = $2::jsonb, updated_at = now() WHERE id = $1`, [
    id,
    JSON.stringify(nextContent),
  ]);
  return getSiteById(id);
}

export async function setSiteTemplate(siteId, templateId) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");

  const site = await getSiteById(id);
  if (!site) throw new Error("Site not found");

  const nextId = resolveTemplateId(templateId);
  const nextContent = applyTemplateToContent(site.content, nextId);
  await query(`UPDATE sites SET content = $2::jsonb, updated_at = now() WHERE id = $1`, [
    id,
    JSON.stringify(nextContent),
  ]);
  return getSiteById(id);
}

export async function setSiteLayout(siteId, layout) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");

  const site = await getSiteById(id);
  if (!site) throw new Error("Site not found");

  const resolved = layout === "one-page" ? "one-page" : "multi-page";
  const current = site.content?.layout === "one-page" ? "one-page" : "multi-page";
  if (current === resolved) {
    return site;
  }

  const nextContent = setLayoutOnContent(site.content, resolved);
  await query(`UPDATE sites SET content = $2::jsonb, updated_at = now() WHERE id = $1`, [
    id,
    JSON.stringify(nextContent),
  ]);
  return getSiteById(id);
}

/**
 * Self-serve Get started signup. Creates the owner and sample site immediately.
 * Generates owner password, saves hash in DB, returns plaintext once for email.
 */
export async function signupOwnerSampleSite({
  name,
  email,
  websiteName,
  businessType,
  region = "usa",
}) {
  const ownerEmail = String(email || "").toLowerCase().trim();
  const ownerName = String(name || "").trim();
  const brandName = String(websiteName || "").trim() || ownerName || "My Business";
  const resolvedType = resolveTemplateId(businessType || "other");
  const resolvedRegion = String(region || "usa").trim() || "usa";

  if (!ownerEmail) throw new Error("Email is required");
  if (await emailAlreadyRegistered(ownerEmail)) {
    const error = new Error("This email is already registered.");
    error.code = "already_registered";
    throw error;
  }

  const ownerPassword = generateOwnerPassword();
  const passwordHash = await hashPassword(ownerPassword);
  const resolvedLayout = "one-page";
  const content = normalizeSiteContent(
    createDefaultSiteContent({
      brandName,
      address: "",
      layout: resolvedLayout,
      template: resolvedType,
      businessType: resolvedType,
    }),
  );

  const baseSlug = slugify(brandName) || "business";
  let slug = baseSlug;
  let i = 1;
  while (true) {
    const slugCheck = await query(`SELECT id FROM sites WHERE slug = $1`, [slug]);
    if (!slugCheck.rows.length) break;
    slug = `${baseSlug}-${i++}`;
  }

  try {
    return await withTransaction(async (client) => {
      const taken = await client.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [ownerEmail]);
      if (taken.rows.length) {
        const error = new Error("This email is already registered.");
        error.code = "already_registered";
        throw error;
      }

      const siteRes = await client.query(
        `INSERT INTO sites (slug, conversation_id, owner_id, status, content)
         VALUES ($1, NULL, NULL, 'draft', $2::jsonb)
         RETURNING *`,
        [slug, JSON.stringify(content)],
      );
      const site = mapSite(siteRes.rows[0]);

      const userRes = await client.query(
        `INSERT INTO users (email, name, role, site_id, password_hash, must_change_password, region)
         VALUES ($1, $2, 'owner', $3, $4, true, $5)
         RETURNING *`,
        [ownerEmail, ownerName || brandName, site.id, passwordHash, resolvedRegion],
      );
      const ownerId = Number(userRes.rows[0].id);

      await client.query(`UPDATE sites SET owner_id = $2, updated_at = now() WHERE id = $1`, [
        site.id,
        ownerId,
      ]);

      return {
        siteId: site.id,
        slug,
        ownerId,
        ownerEmail,
        ownerName: ownerName || brandName,
        ownerPassword,
        layout: resolvedLayout,
      };
    });
  } catch (error) {
    if (error?.code === "23505") {
      const duplicate = new Error("This email is already registered.");
      duplicate.code = "already_registered";
      throw duplicate;
    }
    throw error;
  }
}

/** Undo a signup if the temporary-login email could not be sent. */
export async function rollbackSignupDraft({ siteId, ownerId }) {
  const sid = toInt(siteId);
  const oid = toInt(ownerId);
  if (oid != null) {
    await query(`DELETE FROM users WHERE id = $1 AND role = 'owner'`, [oid]);
  }
  if (sid != null) {
    await query(`UPDATE conversations SET site_id = NULL, updated_at = now() WHERE site_id = $1`, [
      sid,
    ]);
    await query(`DELETE FROM sites WHERE id = $1`, [sid]);
  }
}

/**
 * Guest self-serve sample site after email verify (chat token).
 * Generates owner password, saves hash in DB, returns plaintext once.
 */
export async function createSampleSiteForGuest({
  accessToken,
  brandName,
  layout = "one-page",
  address = "",
}) {
  const data = await getConversationByToken(accessToken);
  if (!data) throw new Error("Conversation not found");

  const { conversation } = data;
  if (!conversation.emailVerified) {
    throw new Error("Verify your email by opening the chat link from your inbox first.");
  }
  if (conversation.siteId) {
    throw new Error("A sample site already exists for this chat.");
  }
  if (!conversation.email) {
    throw new Error("This conversation has no email on file.");
  }

  const ownerPassword = generateOwnerPassword();
  const draft = await createDraftFromConversation({
    conversationId: conversation.id,
    brandName: brandName || conversation.websiteName || conversation.name || "My Business",
    ownerEmail: conversation.email,
    ownerPassword,
    address,
    layout,
  });

  return {
    ...draft,
    conversationId: conversation.id,
  };
}

export async function createDraftFromConversation({
  conversationId,
  brandName,
  ownerEmail,
  ownerPassword,
  phone,
  address,
  layout = "one-page",
  template,
  businessType,
  contentOverrides,
}) {
  const convId = toInt(conversationId);
  if (convId == null) throw new Error("Conversation not found");

  const convRes = await query(`SELECT * FROM conversations WHERE id = $1`, [convId]);
  const conversation = mapConversation(convRes.rows[0]);
  if (!conversation) throw new Error("Conversation not found");

  const email = String(ownerEmail || "").toLowerCase().trim();
  const existingUser = await query(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existingUser.rows.length) throw new Error("Owner email already exists");

  const baseSlug = slugify(brandName || conversation.name || "business");
  let slug = baseSlug;
  let i = 1;
  while (true) {
    const slugCheck = await query(`SELECT id FROM sites WHERE slug = $1`, [slug]);
    if (!slugCheck.rows.length) break;
    slug = `${baseSlug}-${i++}`;
  }

  const resolvedLayout = layout === "multi-page" ? "multi-page" : "one-page";
  const resolvedTemplate = resolveTemplateId(
    template || businessType || conversation.businessType || "other",
  );
  const content = normalizeSiteContent({
    ...createDefaultSiteContent({
      brandName: brandName || conversation.name || "Your Business",
      address: address || "",
      layout: resolvedLayout,
      template: resolvedTemplate,
      businessType: businessType || conversation.businessType,
    }),
    ...(contentOverrides || {}),
    layout: resolvedLayout,
    template: resolvedTemplate,
  });

  const passwordHash = await hashPassword(ownerPassword);

  return withTransaction(async (client) => {
    const siteRes = await client.query(
      `INSERT INTO sites (slug, conversation_id, owner_id, status, content)
       VALUES ($1, $2, NULL, 'draft', $3::jsonb)
       RETURNING *`,
      [slug, convId, JSON.stringify(content)],
    );
    const site = mapSite(siteRes.rows[0]);

    const userRes = await client.query(
      `INSERT INTO users (email, name, role, site_id, password_hash, must_change_password, region)
       VALUES ($1, $2, 'owner', $3, $4, true, $5)
       RETURNING *`,
      [email, brandName || conversation.name || "Site owner", site.id, passwordHash, conversation.region || 'usa'],
    );
    const ownerId = Number(userRes.rows[0].id);

    await client.query(`UPDATE sites SET owner_id = $2, updated_at = now() WHERE id = $1`, [
      site.id,
      ownerId,
    ]);
    await client.query(
      `UPDATE conversations SET site_id = $2, updated_at = now() WHERE id = $1`,
      [convId, site.id],
    );

    return {
      siteId: site.id,
      slug,
      ownerEmail: email,
      ownerPassword,
      layout: resolvedLayout,
    };
  });
}

export async function listSites() {
  const { rows } = await query(`SELECT * FROM sites ORDER BY updated_at DESC`);
  return rows.map((row) => withNormalizedContent(mapSite(row)));
}

export async function countSitesByOwner(ownerId) {
  const id = toInt(ownerId);
  if (id == null) return 0;
  const { rows } = await query(
    `SELECT COUNT(*)::int AS c FROM sites WHERE owner_id = $1`,
    [id],
  );
  return Number(rows[0]?.c) || 0;
}

export async function listSitesByOwner(ownerId) {
  const id = toInt(ownerId);
  if (id == null) return [];
  const { rows } = await query(
    `SELECT * FROM sites WHERE owner_id = $1 ORDER BY updated_at DESC, id DESC`,
    [id],
  );
  const sites = rows.map((row) => withNormalizedContent(mapSite(row)));
  return Promise.all(sites.map((site) => withCartAddonGate(site)));
}

export function isSiteLive(site) {
  const status = String(site?.status || "").toLowerCase();
  return status === "live" || status === "published";
}

export async function countLiveSitesByOwner(ownerId) {
  const id = toInt(ownerId);
  if (id == null) return 0;
  const { rows } = await query(
    `SELECT COUNT(*)::int AS c
     FROM sites
     WHERE owner_id = $1 AND lower(status) IN ('live', 'published')`,
    [id],
  );
  return Number(rows[0]?.c) || 0;
}

export async function setSiteLiveStatus(siteId, live) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");
  const next = live ? "live" : "draft";
  const { rowCount } = await query(
    `UPDATE sites SET status = $2, updated_at = now() WHERE id = $1`,
    [id, next],
  );
  if (!rowCount) throw new Error("Site not found");
  return getSiteById(id);
}

/** True when an owner may edit/preview this site (any of their slots, not only active). */
export function ownerOwnsSite(user, site) {
  if (!user || !site) return false;
  if (user.role === "admin") return true;
  if (user.role !== "owner") return false;
  return Number(site.ownerId) === Number(user.id);
}

export async function setActiveSiteForOwner(ownerId, siteId) {
  const oid = toInt(ownerId);
  const sid = toInt(siteId);
  if (oid == null || sid == null) throw new Error("Invalid site");

  const site = await getSiteById(sid);
  if (!site || Number(site.ownerId) !== oid) {
    throw new Error("Site not found");
  }

  const { rowCount } = await query(
    `UPDATE users SET site_id = $2 WHERE id = $1 AND role = 'owner'`,
    [oid, sid],
  );
  if (!rowCount) throw new Error("Owner not found");
  return site;
}

/**
 * Create another website for an existing owner (uses a purchased website slot).
 * Sets the new site as the active editor site.
 */
export async function createOwnerSite(ownerId, { brandName, template, planId = "free" } = {}) {
  const oid = toInt(ownerId);
  if (oid == null) throw new Error("Owner not found");

  const userRes = await query(`SELECT * FROM users WHERE id = $1 AND role = 'owner'`, [oid]);
  const owner = userRes.rows[0];
  if (!owner) throw new Error("Owner not found");

  // Import MAX_WEBSITE_SLOTS from billing
  const { MAX_WEBSITE_SLOTS } = await import("./billing");
  const slots = Math.min(MAX_WEBSITE_SLOTS, Math.max(1, Number(owner.site_slots) || 1));
  const used = await countSitesByOwner(oid);
  if (slots <= 1) {
    throw new Error(
      "Choose a plan for this website on the Plan page first.",
    );
  }
  if (used >= slots) {
    throw new Error(
      `Website limit reached (${used}/${slots}). Choose a plan on the Plan page to add another website.`,
    );
  }

  const name =
    String(brandName || "").trim() ||
    `Website ${used + 1}`;
  const baseSlug = slugify(name) || "website";
  let slug = baseSlug;
  let i = 1;
  while (true) {
    const slugCheck = await query(`SELECT id FROM sites WHERE slug = $1`, [slug]);
    if (!slugCheck.rows.length) break;
    slug = `${baseSlug}-${i++}`;
  }

  const resolvedTemplate = resolveTemplateId(template || "other");
  const resolvedPlanId = String(planId || "free").toLowerCase().trim() || "free";
  if (resolvedPlanId === "free") {
    const { ownerHasFreeWebsite } = await import("./billing");
    if (await ownerHasFreeWebsite(oid)) {
      throw new Error(
        "You can only have one website on the Free plan. Choose Starter, Custom, or Domain for another website.",
      );
    }
  }
  const content = normalizeSiteContent(
    createDefaultSiteContent({
      brandName: name,
      address: "",
      layout: "one-page",
      template: resolvedTemplate,
      businessType: resolvedTemplate,
    }),
  );

  return withTransaction(async (client) => {
    const siteRes = await client.query(
      `INSERT INTO sites (slug, conversation_id, owner_id, status, content, plan_id)
       VALUES ($1, NULL, $2, 'draft', $3::jsonb, $4)
       RETURNING *`,
      [slug, oid, JSON.stringify(content), resolvedPlanId],
    );
    const site = withNormalizedContent(mapSite(siteRes.rows[0]));

    await client.query(`UPDATE users SET site_id = $2 WHERE id = $1`, [oid, site.id]);

    return site;
  });
}

export async function deleteSite(siteId) {
  const id = toInt(siteId);
  if (id == null) throw new Error("Site not found");

  return withTransaction(async (client) => {
    const siteRes = await client.query(`SELECT * FROM sites WHERE id = $1`, [id]);
    const site = mapSite(siteRes.rows[0]);
    if (!site) throw new Error("Site not found");

    await client.query(
      `UPDATE conversations SET site_id = NULL, updated_at = now() WHERE site_id = $1`,
      [id],
    );

    const ownerId = site.ownerId;
    let otherSites = 0;
    if (ownerId != null) {
      const countRes = await client.query(
        `SELECT COUNT(*)::int AS c FROM sites WHERE owner_id = $1 AND id <> $2`,
        [ownerId, id],
      );
      otherSites = Number(countRes.rows[0]?.c) || 0;

      if (otherSites > 0) {
        // Keep the owner account; point active site at another owned site if needed
        await client.query(
          `UPDATE users
           SET site_id = (
             SELECT id FROM sites
             WHERE owner_id = $1 AND id <> $2
             ORDER BY updated_at DESC
             LIMIT 1
           )
           WHERE id = $1 AND role = 'owner' AND (site_id = $2 OR site_id IS NULL)`,
          [ownerId, id],
        );
      } else {
        // Last site for this owner — remove login (sessions cascade)
        await client.query(
          `DELETE FROM users WHERE role = 'owner' AND (id = $1 OR site_id = $2)`,
          [ownerId, id],
        );
      }
    } else {
      await client.query(`DELETE FROM users WHERE role = 'owner' AND site_id = $1`, [id]);
    }

    await client.query(`DELETE FROM sites WHERE id = $1`, [id]);

    return {
      id: site.id,
      slug: site.slug,
      conversationId: site.conversationId,
    };
  });
}
