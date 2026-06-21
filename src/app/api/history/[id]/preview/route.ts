import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { PUBLIC_MODEL_TIERS, isModelTierId } from "@/lib/publicModelTiers";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ success: false, error: "历史服务尚未配置" }, { status: 503 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ success: false, error: "请先登录" }, { status: 401 });
  const { id } = await params;
  const { data, error } = await supabase
    .from("generations")
    .select("id,model_tier,created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ success: false, error: "预览信息读取失败" }, { status: 500 });
  if (!data) return NextResponse.json({ success: false, error: "历史记录不存在" }, { status: 404 });
  const tier = isModelTierId(data.model_tier) ? PUBLIC_MODEL_TIERS.find((item) => item.id === data.model_tier) : null;
  return NextResponse.json({
    success: true,
    originalImageUrl: `/api/history/${id}/image?variant=original`,
    modelLabel: tier?.label ?? "未知模型",
    createdAt: data.created_at,
  });
}
