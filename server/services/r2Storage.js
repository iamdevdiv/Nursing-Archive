import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import path from "path";

// Helper to determine Content-Type based on extension
export const getMimeTypeFromExt = (ext = "") => {
  const cleanExt = ext.toLowerCase();
  if (cleanExt === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (cleanExt === ".doc") return "application/msword";
  return "application/pdf";
};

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
    const accountId = (process.env.R2_ACCOUNT_ID || "").trim();
    const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
    const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();

    s3ClientInstance = new S3Client({
      region: "auto",
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }

  return s3ClientInstance;
};

/**
 * Generate a presigned PUT URL for direct browser-to-R2 upload (Bypasses Vercel 4.5MB payload limit)
 */
export const getR2PresignedUploadUrl = async (originalName, mimeType) => {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured");
  }

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const ext = path.extname(originalName).toLowerCase() || ".pdf";
  const contentType = mimeType || getMimeTypeFromExt(ext);
  const uniqueKey = `documents/${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: uniqueKey,
    ContentType: contentType,
  });

  // URL valid for 15 minutes (900 seconds)
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });

  return {
    uploadUrl,
    key: uniqueKey,
    bucket: bucketName,
  };
};

/**
 * Upload buffer directly to Cloudflare R2 (Server-side upload fallback)
 */
export const uploadToR2 = async (fileBuffer, originalName, mimeType) => {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured");
  }

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const ext = path.extname(originalName).toLowerCase() || ".pdf";
  const contentType = mimeType || getMimeTypeFromExt(ext);
  const uniqueKey = `documents/${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: uniqueKey,
    Body: fileBuffer,
    ContentType: contentType,
  });

  await client.send(command);

  return {
    key: uniqueKey,
    bucket: bucketName,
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

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  const response = await client.send(command);
  return response.Body;
};

/**
 * Download object buffer directly from Cloudflare R2
 */
export const getR2ObjectBuffer = async (key) => {
  const stream = await getR2ObjectStream(key);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

/**
 * Upload a buffer to Cloudflare R2 with a specified key
 */
export const uploadBufferWithKeyToR2 = async (fileBuffer, key, mimeType = "application/pdf") => {
  const client = getR2Client();
  if (!client) {
    throw new Error("Cloudflare R2 is not configured");
  }

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: fileBuffer,
    ContentType: mimeType,
  });

  await client.send(command);

  return {
    key,
    bucket: bucketName,
    size: fileBuffer.length,
  };
};

/**
 * Generate a high-speed presigned URL for inline viewing (PDFs only)
 */
export const getR2PresignedViewUrl = async (key, displayName, targetExt = ".pdf") => {
  const client = getR2Client();
  if (!client) return null;

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const ext = targetExt.startsWith(".") ? targetExt : `.${targetExt}`;
  const contentType = ext.toLowerCase() === ".pdf" ? "application/pdf" : getMimeTypeFromExt(ext);
  const baseName = displayName.replace(/\.(pdf|docx|doc)$/i, "");
  const safeFilename = `${baseName}${ext}`;

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
    ResponseContentType: contentType,
    ResponseContentDisposition: `inline; filename="${encodeURIComponent(safeFilename)}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
  });

  // URL expires in 1 hour (3600 seconds)
  return await getSignedUrl(client, command, { expiresIn: 3600 });
};

/**
 * Generate a high-speed presigned URL for direct downloading (PDF & DOCX)
 */
export const getR2PresignedDownloadUrl = async (key, displayName, targetExt = ".pdf") => {
  const client = getR2Client();
  if (!client) return null;

  const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
  const ext = targetExt.startsWith(".") ? targetExt : `.${targetExt}`;
  const contentType = ext.toLowerCase() === ".docx"
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    : ext.toLowerCase() === ".doc"
    ? "application/msword"
    : "application/pdf";
  const baseName = displayName.replace(/\.(pdf|docx|doc)$/i, "");
  const safeFilename = `${baseName}${ext}`;

  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: key,
    ResponseContentType: contentType,
    ResponseContentDisposition: `attachment; filename="${encodeURIComponent(safeFilename)}"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
  });

  // URL expires in 1 hour (3600 seconds)
  return await getSignedUrl(client, command, { expiresIn: 3600 });
};

/**
 * Delete object from Cloudflare R2
 */
export const deleteFromR2 = async (key) => {
  const client = getR2Client();
  if (!client) return false;

  try {
    const bucketName = (process.env.R2_BUCKET_NAME || "").trim();
    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    });
    await client.send(command);
    return true;
  } catch (err) {
    console.error(`Failed to delete key ${key} from R2:`, err.message);
    return false;
  }
};
