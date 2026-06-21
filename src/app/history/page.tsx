import { redirect } from "next/navigation";
import {
  HistoryGrid,
  type GenerationHistoryRecord,
} from "@/components/history/HistoryGrid";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_MODEL_TIERS, isModelTierId } from "@/lib/publicModelTiers";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  if (!isSupabaseConfigured()) redirect("/login");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/history");

  const { data, error } = await supabase
    .from("generations")
    .select("id, model_tier, model_label, aspect_ratio, cost_credits, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const records = (data ?? []).flatMap((record) => {
    if (!isModelTierId(record.model_tier)) return [];
    const tier = PUBLIC_MODEL_TIERS.find((item) => item.id === record.model_tier);
    if (!tier) return [];
    return [{ ...record, model_label: tier.label } as GenerationHistoryRecord];
  });

  return (
    <div className="bg-slate-50/70 py-12 sm:py-16">
      <div className="page-shell">
        <p className="section-kicker">账户生成记录</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">生成历史</h1>
        <p className="mt-3 max-w-2xl text-slate-600">这里只展示你的个人生成记录，不包含隐藏提示词或第三方模型信息。</p>
        <HistoryGrid
          records={records}
          errorMessage={error ? "历史记录读取失败，请稍后刷新页面重试。" : undefined}
        />
      </div>
    </div>
  );
}
