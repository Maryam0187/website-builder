import { promises as fs } from "fs";
import path from "path";
import { detectImageType, maxImageBytes } from "./image-rules.js";

export { detectImageType, maxImageBytes };

export function mediaObjectKey(siteId, ext, { profile = false, id }) {
  const folder = profile ? "profile" : "images";
  return `sites/${Number(siteId)}/${folder}/${id}.${ext}`;
}

export function mediaPublicUrl(publicBase, key) {
  const base = String(publicBase || "").replace(/\/+$/, "");
  return `${base}/${key}`;
}

export function mediaConfig() {
  const endpoint = String(process.env.R2_ENDPOINT || "").trim();
  const bucket = String(process.env.R2_MEDIA_BUCKET || "").trim();
  const publicUrl = String(process.env.R2_MEDIA_PUBLIC_URL || "").trim();
  const accessKeyId = String(process.env.R2_MEDIA_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(process.env.R2_MEDIA_SECRET_ACCESS_KEY || "").trim();
  return { endpoint, bucket, publicUrl, accessKeyId, secretAccessKey };
}

export function mediaConfigError(config = mediaConfig()) {
  if (
    !config.endpoint ||
    !config.bucket ||
    !config.publicUrl ||
    !config.accessKeyId ||
    !config.secretAccessKey
  ) {
    return "Image storage is not configured";
  }
  return null;
}

/** Local `next dev` stores files on disk when the R2 media env is unset. */
export function shouldStoreMediaLocally({
  nodeEnv = process.env.NODE_ENV,
  config = mediaConfig(),
} = {}) {
  if (nodeEnv === "production") return false;
  return Boolean(mediaConfigError(config));
}

export function localMediaUrl(key) {
  return `/uploads/${key}`;
}

export async function putLocalMediaObject({ key, body }) {
  if (!/^[a-z0-9./_-]+$/i.test(key) || key.includes("..")) {
    throw new Error("Invalid image path");
  }
  const root = path.resolve(process.cwd(), "public", "uploads");
  const filePath = path.resolve(root, key);
  if (!filePath.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid image path");
  }
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, body);
  return { url: localMediaUrl(key), key };
}
