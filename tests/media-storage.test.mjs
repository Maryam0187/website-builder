import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { promises as fs } from "fs";
import path from "path";
import { imageUploadError } from "../src/lib/image-rules.js";
import {
  detectImageType,
  localMediaUrl,
  mediaApiEndpoint,
  mediaObjectKey,
  mediaPublicUrl,
  mediaStoredKey,
  putLocalMediaObject,
  repairMediaUrl,
  shouldStoreMediaLocally,
} from "../src/lib/media-storage.js";

describe("media storage", () => {
  it("detects jpeg, png, and webp", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = Buffer.alloc(12);
    webp.write("RIFF", 0, "ascii");
    webp.write("WEBP", 8, "ascii");
    assert.equal(detectImageType(jpeg).ext, "jpg");
    assert.equal(detectImageType(png).contentType, "image/png");
    assert.equal(detectImageType(webp).ext, "webp");
    assert.equal(detectImageType(Buffer.from("not-an-image!!")), null);
    const gif = Buffer.alloc(12);
    gif.write("GIF89a", 0, "ascii");
    assert.equal(imageUploadError(gif), "Use a JPEG, PNG, or WebP image");
    assert.equal(imageUploadError(Buffer.alloc(0)), "Choose an image");
    assert.equal(imageUploadError(Buffer.alloc(5 * 1024 * 1024 + 1)), "Image must be 5MB or smaller");
    const webpBytes = Buffer.alloc(12);
    webpBytes.write("RIFF", 0, "ascii");
    webpBytes.write("WEBP", 8, "ascii");
    assert.equal(imageUploadError(new Uint8Array(webpBytes)), null);
  });

  it("builds a profile key and a public url", () => {
    assert.equal(
      mediaObjectKey(12, "jpg", { profile: true, id: "abc" }),
      "sites/12/profile/abc.jpg",
    );
    assert.equal(
      mediaObjectKey(12, "png", { profile: false, id: "abc" }),
      "sites/12/images/abc.png",
    );
    assert.equal(
      mediaPublicUrl("https://pub.r2.dev/", "sites/12/profile/abc.jpg", "builderimage"),
      "https://pub.r2.dev/builderimage/sites/12/profile/abc.jpg",
    );
    const endpoint = "https://account.r2.cloudflarestorage.com/builderimage";
    assert.equal(mediaApiEndpoint(endpoint, "builderimage"), "https://account.r2.cloudflarestorage.com");
    assert.equal(
      mediaApiEndpoint("https://account.r2.cloudflarestorage.com", "builderimage"),
      "https://account.r2.cloudflarestorage.com",
    );
    assert.equal(
      mediaStoredKey("builderimage", "sites/1/profile/abc.jpg"),
      "builderimage/sites/1/profile/abc.jpg",
    );
    assert.equal(
      mediaStoredKey("builderimage", "builderimage/sites/1/profile/abc.jpg"),
      "builderimage/sites/1/profile/abc.jpg",
    );
    assert.equal(
      repairMediaUrl("https://pub.r2.dev/sites/1/profile/abc.jpg", {
        bucket: "builderimage",
        publicUrl: "https://pub.r2.dev",
      }),
      "https://pub.r2.dev/builderimage/sites/1/profile/abc.jpg",
    );
  });

  it("uses local disk only outside production when R2 media env is missing", () => {
    const empty = {
      endpoint: "",
      bucket: "",
      publicUrl: "",
      accessKeyId: "",
      secretAccessKey: "",
    };
    const ready = {
      endpoint: "https://example.r2.cloudflarestorage.com",
      bucket: "builderimage",
      publicUrl: "https://pub.r2.dev",
      accessKeyId: "key",
      secretAccessKey: "secret",
    };
    assert.equal(shouldStoreMediaLocally({ nodeEnv: "development", config: empty }), true);
    assert.equal(shouldStoreMediaLocally({ nodeEnv: "production", config: empty }), false);
    assert.equal(shouldStoreMediaLocally({ nodeEnv: "development", config: ready }), false);
  });

  it("writes a local upload under public/uploads", async () => {
    const key = "sites/0/profile/media-storage-test.jpg";
    const body = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const stored = await putLocalMediaObject({ key, body });
    assert.equal(stored.url, localMediaUrl(key));
    const filePath = path.join(process.cwd(), "public", "uploads", key);
    const written = await fs.readFile(filePath);
    assert.deepEqual(written, body);
    await fs.rm(path.join(process.cwd(), "public", "uploads", "sites", "0"), { recursive: true });
  });
});
