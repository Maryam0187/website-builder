import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  mediaApiEndpoint,
  mediaConfig,
  mediaConfigError,
  mediaPublicUrl,
  mediaStoredKey,
} from "@/lib/media-storage";

let client;
let clientEndpoint;

function r2Client(config) {
  const endpoint = mediaApiEndpoint(config.endpoint, config.bucket);
  if (!client || clientEndpoint !== endpoint) {
    clientEndpoint = endpoint;
    client = new S3Client({
      region: "auto",
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export async function putMediaObject({ key, body, contentType }) {
  const config = mediaConfig();
  const missing = mediaConfigError(config);
  if (missing) {
    const error = new Error(missing);
    error.code = "MEDIA_NOT_CONFIGURED";
    throw error;
  }

  const storedKey = mediaStoredKey(config.bucket, key);
  await r2Client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: storedKey,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return { url: mediaPublicUrl(config.publicUrl, storedKey, config.bucket), key: storedKey };
}

export async function deleteMediaObject(key) {
  const config = mediaConfig();
  const missing = mediaConfigError(config);
  if (missing) {
    const error = new Error(missing);
    error.code = "MEDIA_NOT_CONFIGURED";
    throw error;
  }
  const objectKey = String(key || "").replace(/^\/+/, "");
  if (!objectKey) return;
  await r2Client(config).send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: objectKey,
    }),
  );
}
