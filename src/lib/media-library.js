import { promises as fs } from "fs";
import path from "path";
import { query, withTransaction } from "./db";
import { listSitesByOwner } from "./store-actions";
import { deleteMediaObject } from "./r2-media";
import { mediaConfig } from "./media-storage";
import {
  IMAGE_PACK_ID,
  IMAGE_PACK_SIZE,
  collectContentUrls,
  imageAllowance,
} from "./media-quota";

export { IMAGE_PACK_ID, IMAGE_PACK_SIZE, collectContentUrls, imageAllowance };

function mapMedia(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    siteId: row.site_id == null ? null : Number(row.site_id),
    url: row.url,
    objectKey: row.object_key,
    bytes: Number(row.bytes) || 0,
    contentType: row.content_type,
    createdAt: row.created_at,
  };
}

function siteLabel(site) {
  const name = site?.content?.brand?.name;
  if (typeof name === "string" && name.trim()) return name.trim();
  if (site?.slug) return site.slug;
  return `Website ${site?.id}`;
}

function objectKeyFromUrl(url) {
  const value = String(url || "");
  if (value.startsWith("/uploads/")) return value.slice("/uploads/".length);
  const base = String(mediaConfig().publicUrl || "").replace(/\/+$/, "");
  if (base && value.startsWith(`${base}/`)) return value.slice(base.length + 1);
  return "";
}

async function rememberWebsiteImages(user, sites) {
  const { rows } = await query(`SELECT url FROM media WHERE user_id = $1`, [user.id]);
  const known = new Set(rows.map((row) => row.url));
  for (const site of sites) {
    for (const url of collectContentUrls(site.content)) {
      if (known.has(url)) continue;
      const objectKey = objectKeyFromUrl(url);
      if (!objectKey || objectKey.includes("..")) continue;
      await query(
        `INSERT INTO media (user_id, site_id, url, object_key, bytes, content_type)
         VALUES ($1, $2, $3, $4, 0, '')`,
        [user.id, site.id, url, objectKey],
      );
      known.add(url);
    }
  }
}

export async function listMediaForUser(user) {
  const sites = await listSitesByOwner(user.id);
  await rememberWebsiteImages(user, sites);
  const { rows } = await query(
    `SELECT * FROM media WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
    [user.id],
  );
  const usage = new Map();
  for (const site of sites) {
    const label = siteLabel(site);
    for (const url of collectContentUrls(site.content)) {
      const list = usage.get(url) || [];
      list.push({ id: site.id, name: label });
      usage.set(url, list);
    }
  }
  const items = rows.map((row) => {
    const item = mapMedia(row);
    const onSites = usage.get(item.url) || [];
    return { ...item, used: onSites.length > 0, sites: onSites };
  });
  const allowance = imageAllowance(user);
  return {
    items,
    usedCount: items.length,
    ...allowance,
    packSize: IMAGE_PACK_SIZE,
    packId: IMAGE_PACK_ID,
  };
}

function parseSiteContent(value) {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" ? value : {};
}

function usageKey(ownerId, url) {
  return `${ownerId}\n${url}`;
}

/** Map each owner+image address to the websites that still display it. */
export function mediaUsageByOwner(sites) {
  const usage = new Map();
  for (const site of sites || []) {
    const ownerId = Number(site.ownerId ?? site.owner_id);
    const content = parseSiteContent(site.content);
    const label = siteLabel({ ...site, content });
    for (const url of collectContentUrls(content)) {
      const key = usageKey(ownerId, url);
      const list = usage.get(key) || [];
      list.push({ id: Number(site.id), name: label });
      usage.set(key, list);
    }
  }
  return usage;
}

/** Every stored image, optionally limited to one account. Includes the user list for the filter. */
export async function listAllMediaForAdmin({ userId = null } = {}) {
  const filterId = userId == null ? null : Number(userId);
  const { rows: userRows } = await query(
    `SELECT u.id, u.email, u.name, u.role, COUNT(m.id)::int AS media_count
     FROM users u
     LEFT JOIN media m ON m.user_id = u.id
     WHERE u.role = 'owner' OR EXISTS (SELECT 1 FROM media owned WHERE owned.user_id = u.id)
     GROUP BY u.id
     ORDER BY lower(u.email), u.id`,
  );

  const params = [];
  let where = "";
  if (filterId) {
    params.push(filterId);
    where = "WHERE m.user_id = $1";
  }

  const { rows } = await query(
    `SELECT m.*, u.email AS user_email, u.name AS user_name
     FROM media m
     JOIN users u ON u.id = m.user_id
     ${where}
     ORDER BY m.created_at DESC, m.id DESC`,
    params,
  );

  const ownerIds = [...new Set(rows.map((row) => Number(row.user_id)))];
  let usage = new Map();
  if (ownerIds.length) {
    const { rows: siteRows } = await query(
      `SELECT id, owner_id, slug, content FROM sites WHERE owner_id = ANY($1::bigint[])`,
      [ownerIds],
    );
    usage = mediaUsageByOwner(siteRows);
  }

  const items = rows.map((row) => {
    const item = mapMedia(row);
    const sites = usage.get(usageKey(item.userId, item.url)) || [];
    return {
      ...item,
      userEmail: row.user_email,
      userName: row.user_name || "",
      used: sites.length > 0,
      sites,
    };
  });

  return {
    items,
    total: items.length,
    userId: filterId,
    users: userRows.map((row) => ({
      id: Number(row.id),
      email: row.email,
      name: row.name || "",
      role: row.role,
      mediaCount: Number(row.media_count) || 0,
    })),
  };
}

export async function saveUploadedMedia(user, { siteId, url, objectKey, bytes, contentType }) {
  return withTransaction(async (client) => {
    await client.query(`SELECT id FROM users WHERE id = $1 FOR UPDATE`, [user.id]);
    const count = await client.query(`SELECT COUNT(*)::int AS c FROM media WHERE user_id = $1`, [user.id]);
    const used = Number(count.rows[0]?.c) || 0;
    const allowance = imageAllowance(user);
    if (used >= allowance.allowance) {
      const error = new Error(
        `Image limit reached (${allowance.allowance}). Buy ${IMAGE_PACK_SIZE} more images to keep uploading.`,
      );
      error.code = "MEDIA_LIMIT";
      error.allowance = allowance.allowance;
      error.used = used;
      throw error;
    }
    const inserted = await client.query(
      `INSERT INTO media (user_id, site_id, url, object_key, bytes, content_type)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [user.id, siteId, url, objectKey, bytes, contentType],
    );
    return mapMedia(inserted.rows[0]);
  });
}

async function removeLocalFile(objectKey) {
  const key = String(objectKey || "").replace(/^\/+/, "");
  if (!key || key.includes("..")) return;
  const root = path.resolve(process.cwd(), "public", "uploads");
  const filePath = path.resolve(root, key);
  if (!filePath.startsWith(`${root}${path.sep}`)) return;
  await fs.rm(filePath, { force: true });
}

export async function deleteMediaForUser(user, mediaId) {
  const id = Number(mediaId);
  if (!Number.isInteger(id) || id <= 0) {
    return { error: "Image not found", status: 404 };
  }
  const { rows } = await query(`SELECT * FROM media WHERE id = $1 AND user_id = $2`, [id, user.id]);
  const item = mapMedia(rows[0]);
  if (!item) return { error: "Image not found", status: 404 };

  const library = await listMediaForUser(user);
  const current = library.items.find((entry) => entry.id === item.id);
  if (current?.used) {
    const names = current.sites.map((site) => site.name).join(", ");
    return {
      error: `This image is used on ${names}. Remove it from the website first.`,
      status: 409,
    };
  }

  await removeLocalFile(item.objectKey);
  try {
    await deleteMediaObject(item.objectKey);
  } catch (error) {
    if (error?.code !== "MEDIA_NOT_CONFIGURED") throw error;
  }
  await query(`DELETE FROM media WHERE id = $1 AND user_id = $2`, [item.id, user.id]);
  return { ok: true };
}
