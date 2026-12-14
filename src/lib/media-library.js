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
