import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import path from "path";

// Check if Cloudflare R2 environment variables are configured
export const isR2Configured = () => {
  return !!(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET_NAME
  );
};

// S3 Client initialized for Cloudflare R2
let s3ClientInstance = null;

export const getR2Client = () => {
  if (!isR2Configured()) return null;

  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: "auto",
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  return s3ClientInstance;
};

/**
 * Upload PDF buffer directly to Cloudflare R2
 */
export const uploadToR2 = async (fileBuffer, originalName, mimeType = "application/pdf") => {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured");
  }

  const ext = path.extname(originalName).toLowerCase() || ".pdf";
  const uniqueKey = `pdfs/${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

  const command = new PutObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: uniqueKey,
    Body: fileBuffer,
    ContentType: mimeType,
  });

  await client.send(command);

  return {
    key: uniqueKey,
    bucket: process.env.R2_BUCKET_NAME,
    size: fileBuffer.length,
  };
};

/**
 * Get readable stream from Cloudflare R2
 */
export const getR2ObjectStream = async (key) => {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured");
  }

  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
  });

  const response = await client.send(command);
  return response.Body;
};

/**
 * Generate a high-speed presigned URL for inline viewing
 */
export const getR2PresignedViewUrl = async (key, displayName) => {
  const client = getR2Client();
  if (!client) return null;

  const safeFilename = displayName.endsWith(".pdf")
    ? displayName
    : `${displayName}.pdf`;

  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
    ResponseContentType: "application/pdf",
    ResponseContentDisposition: `inline; filename="${encodeURIComponent(safeFilename)}"`,
  });

  // URL expires in 1 hour (3600 seconds)
  return await getSignedUrl(client, command, { expiresIn: 3600 });
};

/**
 * Generate a high-speed presigned URL for direct downloading
 */
export const getR2PresignedDownloadUrl = async (key, displayName) => {
  const client = getR2Client();
  if (!client) return null;

  const safeFilename = displayName.endsWith(".pdf")
    ? displayName
    : `${displayName}.pdf`;

  const command = new GetObjectCommand({
    Bucket: process.env.R2_BUCKET_NAME,
    Key: key,
    ResponseContentType: "application/pdf",
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(safeFilename)}"`,
  });

  // URL expires in 1 hour (3600 seconds)
  return await getSignedUrl(client, command, { expiresIn: 3600 });
};

/**
 * Delete PDF object from Cloudflare R2
 */
export const deleteFromR2 = async (key) => {
  const client = getR2Client();
  if (!client) return false;

  try {
    const command = new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
    });
    await client.send(command);
    return true;
  } catch (err) {
    console.error(`Failed to delete key ${key} from R2:`, err.message);
    return false;
  }
};
