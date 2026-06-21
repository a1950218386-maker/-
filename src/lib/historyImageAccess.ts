import "server-only";

import type { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { GENERATION_BUCKET } from "@/lib/generationStorage";

type UserClient = Awaited<ReturnType<typeof createClient>>;
export type HistoryImageVariant = "original" | "thumbnail";

function isMissingColumnError(error: { code?: string; message?: string }) {
  return error.code === "42703" || error.code === "PGRST204" || error.message?.includes("column") === true;
}

export async function readOwnedHistoryImage(
  supabase: UserClient,
  id: string,
  userId: string,
  variant: HistoryImageVariant,
) {
  const column = variant === "thumbnail" ? "thumbnail_image_url" : "original_image_url";
  const preferred = await supabase.from("generations").select(column).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!preferred.error) {
    const row = preferred.data as Record<string, unknown> | null;
    if (typeof row?.[column] === "string" && row[column].length > 0) return { value: row[column] as string };
  } else if (!isMissingColumnError(preferred.error)) {
    return { error: preferred.error };
  }

  const fallback = await supabase.from("generations").select("image_url").eq("id", id).eq("user_id", userId).maybeSingle();
  if (fallback.error) return { error: fallback.error };
  return { value: fallback.data?.image_url ?? null };
}

function extensionForMimeType(mimeType: string) {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

function downloadFilename(createdAt: string | null, mimeType: string) {
  const date = createdAt ? new Date(createdAt) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const stamp = `${safeDate.getFullYear()}${String(safeDate.getMonth() + 1).padStart(2, "0")}${String(safeDate.getDate()).padStart(2, "0")}-${String(safeDate.getHours()).padStart(2, "0")}${String(safeDate.getMinutes()).padStart(2, "0")}`;
  return `suda-tryon-${stamp}.${extensionForMimeType(mimeType)}`;
}

function binaryResponse(bytes: ArrayBuffer, mimeType: string, createdAt: string | null, download: boolean) {
  const headers: Record<string, string> = {
    "Content-Type": mimeType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (download) headers["Content-Disposition"] = `attachment; filename="${downloadFilename(createdAt, mimeType)}"`;
  return new Response(bytes, { headers });
}

export async function historyImageResponse(input: {
  value: string;
  userId: string;
  createdAt?: string | null;
  download?: boolean;
}) {
  const storageMatch = input.value.match(/^storage:\/\/([^/]+)\/(.+)$/);
  if (storageMatch) {
    const [, bucket, objectPath] = storageMatch;
    if (bucket !== GENERATION_BUCKET || !objectPath.startsWith(`users/${input.userId}/generations/`)) return null;
    const { data, error } = await createAdminClient().storage.from(bucket).download(objectPath);
    if (error || !data) return null;
    return binaryResponse(await data.arrayBuffer(), data.type || (objectPath.endsWith(".webp") ? "image/webp" : "image/png"), input.createdAt ?? null, Boolean(input.download));
  }

  const dataUrl = input.value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i);
  if (dataUrl) {
    const bytes = Buffer.from(dataUrl[2].replace(/\s/g, ""), "base64");
    if (!bytes.length) return null;
    return binaryResponse(Uint8Array.from(bytes).buffer, dataUrl[1].toLowerCase(), input.createdAt ?? null, Boolean(input.download));
  }

  if (/^https?:\/\//i.test(input.value)) {
    const response = await fetch(input.value, { cache: "no-store" });
    if (!response.ok) return null;
    const mimeType = response.headers.get("content-type") || "image/png";
    if (!mimeType.startsWith("image/")) return null;
    return binaryResponse(await response.arrayBuffer(), mimeType, input.createdAt ?? null, Boolean(input.download));
  }
  return null;
}
