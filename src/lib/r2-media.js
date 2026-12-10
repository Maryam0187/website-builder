import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mediaConfig, mediaConfigError, mediaPublicUrl } from "@/lib/media-storage";

let client;

function r2Client(config) {
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: config.endpoint,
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

  await r2Client(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  return { url: mediaPublicUrl(config.publicUrl, key), key };
}
