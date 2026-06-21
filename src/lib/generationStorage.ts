import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { createAdminClient } from "@/lib/supabase/admin";

export const GENERATION_BUCKET = "generation-results";

type AdminClient = ReturnType<typeof createAdminClient>;

export class GenerationStorageError extends Error {
  stage: string;
  code?: string;

  constructor(stage: string, message: string, code?: string) {
    super(message);
    this.name = "GenerationStorageError";
    this.stage = stage;
    this.code = code;
  }
}

function storageFailure(stage: string, error: unknown) {
  const source = error as { message?: string; name?: string; status?: number | string; statusCode?: number | string };
  const message = typeof source?.message === "string" ? source.message.slice(0, 300) : "unknown error";
  const code = String(source?.statusCode ?? source?.status ?? source?.name ?? "");
  console.error("[generate] step failed", { step: stage, code: code || undefined, message });
  return new GenerationStorageError(stage, message, code || undefined);
}

async function sourceToBuffer(imageUrl: string) {
  const dataUrl = imageUrl.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,([\s\S]+)$/i);
  if (dataUrl) return Buffer.from(dataUrl[1].replace(/\s/g, ""), "base64");

  if (/^https?:\/\//i.test(imageUrl)) {
    const response = await fetch(imageUrl, { cache: "no-store" });
    if (!response.ok) throw new Error(`SOURCE_IMAGE_HTTP_${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  }

  if (imageUrl.startsWith("/")) {
    const relativePath = imageUrl.replace(/^\/+/, "");
    return readFile(path.join(process.cwd(), "public", relativePath));
  }

  throw new Error("UNSUPPORTED_IMAGE_SOURCE");
}

export async function ensureGenerationBucket(admin: AdminClient) {
  const existing = await admin.storage.getBucket(GENERATION_BUCKET);
  if (!existing.error) {
    console.info("[generate] step complete", { step: "storage_bucket_check" });
    return;
  }

  const created = await admin.storage.createBucket(GENERATION_BUCKET, {
    public: false,
    fileSizeLimit: 50 * 1024 * 1024,
    allowedMimeTypes: ["image/png", "image/webp"],
  });
  if (created.error && !created.error.message.toLowerCase().includes("already")) {
    throw storageFailure("storage_bucket_create", created.error);
  }
  console.info("[generate] step complete", { step: "storage_bucket_create" });
}

export async function storeGeneratedImage(input: {
  admin: AdminClient;
  userId: string;
  generationId: string;
  imageUrl: string;
}) {
  let source: Buffer;
  try {
    source = await sourceToBuffer(input.imageUrl);
  } catch (error) {
    throw storageFailure("generated_image_decode", error);
  }
  if (!source.length) throw new Error("EMPTY_GENERATED_IMAGE");

  let original: Buffer;
  let thumbnail: Buffer;
  try {
    original = await sharp(source).rotate().png().toBuffer();
  } catch (error) {
    throw storageFailure("original_png_prepare", error);
  }
  try {
    thumbnail = await sharp(original)
      .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 76 })
      .toBuffer();
  } catch (error) {
    throw storageFailure("thumbnail_webp_generate", error);
  }

  const basePath = `users/${input.userId}/generations/${input.generationId}`;
  const originalPath = `${basePath}/original.png`;
  const thumbnailPath = `${basePath}/thumbnail.webp`;
  const bucket = input.admin.storage.from(GENERATION_BUCKET);

  const originalUpload = await bucket.upload(originalPath, original, {
    contentType: "image/png",
    cacheControl: "31536000",
    upsert: false,
  });
  if (originalUpload.error) throw storageFailure("storage_original_upload", originalUpload.error);
  console.info("[generate] step complete", { step: "storage_original_upload" });

  const thumbnailUpload = await bucket.upload(thumbnailPath, thumbnail, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (thumbnailUpload.error) {
    await bucket.remove([originalPath]);
    throw storageFailure("storage_thumbnail_upload", thumbnailUpload.error);
  }
  console.info("[generate] step complete", { step: "storage_thumbnail_upload" });

  return {
    generationId: input.generationId,
    originalPath,
    thumbnailPath,
    originalImageUrl: `storage://${GENERATION_BUCKET}/${originalPath}`,
    thumbnailImageUrl: `storage://${GENERATION_BUCKET}/${thumbnailPath}`,
  };
}

export async function removeStoredImages(admin: AdminClient, paths: string[]) {
  if (!paths.length) return;
  const { error } = await admin.storage.from(GENERATION_BUCKET).remove(paths);
  if (error) console.error("Storage cleanup failed", { message: error.message });
}
