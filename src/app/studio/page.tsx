import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "生成工作台",
  description: "上传模特与产品素材，创建 AI 模特换装效果图。",
};

export default async function StudioPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="page-shell py-20">
        <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
          <h1 className="text-lg font-semibold">Supabase 尚未配置</h1>
          <p className="mt-2 text-sm leading-6">请先填写 `.env.local` 中的 Supabase 环境变量并执行 `supabase/schema.sql`。</p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/studio");

  const { data: profile } = await supabase
    .from("profiles")
    .select("credits")
    .eq("id", user.id)
    .maybeSingle();

  return <StudioWorkspace initialCredits={profile?.credits ?? 0} />;
}
