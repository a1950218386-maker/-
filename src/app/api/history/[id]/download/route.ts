import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { historyImageResponse, readOwnedHistoryImage } from "@/lib/historyImageAccess";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "历史服务尚未配置" }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });
  const { id } = await params;
  const [image, metadata] = await Promise.all([
    readOwnedHistoryImage(supabase, id, user.id, "original"),
    supabase.from("generations").select("created_at").eq("id", id).eq("user_id", user.id).maybeSingle(),
  ]);
  if (image.error || metadata.error) return NextResponse.json({ error: "历史图片读取失败" }, { status: 504 });
  if (!image.value || !metadata.data) return NextResponse.json({ error: "历史图片不存在" }, { status: 404 });
  const response = await historyImageResponse({ value: image.value, userId: user.id, createdAt: metadata.data.created_at, download: true });
  return response ?? NextResponse.json({ error: "历史图片下载失败" }, { status: 502 });
}
