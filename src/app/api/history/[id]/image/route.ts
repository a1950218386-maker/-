import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { historyImageResponse, readOwnedHistoryImage, type HistoryImageVariant } from "@/lib/historyImageAccess";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "历史服务尚未配置" }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "请先登录" }, { status: 401 });

  const variant: HistoryImageVariant = new URL(request.url).searchParams.get("variant") === "thumbnail" ? "thumbnail" : "original";
  const { id } = await params;
  const result = await readOwnedHistoryImage(supabase, id, user.id, variant);
  if (result.error) return NextResponse.json({ error: "历史图片读取失败" }, { status: 504 });
  if (!result.value) return NextResponse.json({ error: "历史图片不存在" }, { status: 404 });
  const response = await historyImageResponse({ value: result.value, userId: user.id });
  return response ?? NextResponse.json({ error: "历史图片读取失败" }, { status: 502 });
}
