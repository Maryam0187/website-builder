export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_DECLARED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export function maxImageBytes() {
  return MAX_IMAGE_BYTES;
}

/** JPEG, PNG, or WebP from file bytes. A declared MIME type is not trusted. */
export function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: "png", contentType: "image/png" };
  }
  if (
    bufferToAscii(buffer, 0, 4) === "RIFF" &&
    bufferToAscii(buffer, 8, 12) === "WEBP"
  ) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}

function bufferToAscii(buffer, start, end) {
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(buffer)) {
    return buffer.toString("ascii", start, end);
  }
  let text = "";
  for (let i = start; i < end; i += 1) text += String.fromCharCode(buffer[i]);
  return text;
}

/** Null when the bytes are an allowed image within the size limit. */
export function imageUploadError(buffer) {
  const length = buffer?.length || 0;
  if (!length) return "Choose an image";
  if (length > MAX_IMAGE_BYTES) return "Image must be 5MB or smaller";
  if (!detectImageType(buffer)) return "Use a JPEG, PNG, or WebP image";
  return null;
}

/** Checks the browser file before it is uploaded. */
export async function imageFileError(file) {
  if (!file) return "Choose an image";
  if (file.size > MAX_IMAGE_BYTES) return "Image must be 5MB or smaller";
  const declared = String(file.type || "").toLowerCase();
  if (declared && !ALLOWED_DECLARED_TYPES.has(declared)) {
    return "Use a JPEG, PNG, or WebP image";
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  return imageUploadError(bytes);
}
