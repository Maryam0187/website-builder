import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { denyIfMustChangePassword, requireUser } from "@/lib/auth";
import { applyRateLimit, rateLimiters } from "@/lib/rate-limit";
import { detectImageType, imageUploadError } from "@/lib/image-rules";
import {
  mediaConfigError,
  mediaObjectKey,
  putLocalMediaObject,
  shouldStoreMediaLocally,
} from "@/lib/media-storage";
import { deleteMediaObject, putMediaObject } from "@/lib/r2-media";
import { saveUploadedMedia } from "@/lib/media-library";
import { getSiteById, ownerOwnsSite } from "@/lib/store-actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const user = await requireUser(["admin", "owner"]);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rateCheck = await applyRateLimit(request, rateLimiters.api, "site-upload", user.id);
  if (rateCheck.limited) return rateCheck.response;

  const blocked = denyIfMustChangePassword(user);
  if (blocked) return blocked;

  const storeLocally = shouldStoreMediaLocally();
  if (!storeLocally && mediaConfigError()) {
    return NextResponse.json({ error: mediaConfigError() }, { status: 503 });
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Upload could not be read" }, { status: 400 });
  }

  const siteId = Number(form.get("siteId"));
  if (!Number.isInteger(siteId) || siteId <= 0) {
    return NextResponse.json({ error: "siteId required" }, { status: 400 });
  }

  const site = await getSiteById(siteId);
  if (!site || !ownerOwnsSite(user, site)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const file = form.get("file");
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "Choose an image" }, { status: 400 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const rejected = imageUploadError(buffer);
  if (rejected) {
    return NextResponse.json({ error: rejected }, { status: 400 });
  }
  const kind = detectImageType(buffer);

  const profile = String(form.get("purpose") || "") === "profile";
  const key = mediaObjectKey(siteId, kind.ext, { profile, id: nanoid(16) });

  try {
    const stored = storeLocally
      ? await putLocalMediaObject({ key, body: buffer })
      : await putMediaObject({
          key,
          body: buffer,
          contentType: kind.contentType,
        });
    try {
      await saveUploadedMedia(user, {
        siteId,
        url: stored.url,
        objectKey: stored.key,
        bytes: buffer.length,
        contentType: kind.contentType,
      });
    } catch (error) {
      if (storeLocally) {
        const root = path.resolve(process.cwd(), "public", "uploads");
        const filePath = path.resolve(root, stored.key);
        if (filePath.startsWith(`${root}${path.sep}`)) await fs.rm(filePath, { force: true });
      } else {
        await deleteMediaObject(stored.key).catch(() => {});
      }
      throw error;
    }
    return NextResponse.json({ url: stored.url });
  } catch (error) {
    if (error?.code === "MEDIA_LIMIT") {
      return NextResponse.json(
        { error: error.message, code: error.code, allowance: error.allowance, used: error.used },
        { status: 402 },
      );
    }
    if (error?.code === "MEDIA_NOT_CONFIGURED") {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("site image upload failed", error?.name || "Error");
    return NextResponse.json({ error: "Could not store the image" }, { status: 502 });
  }
}
