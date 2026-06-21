import { NextResponse } from "next/server";
import { authorizeAdminApi, adminApiError } from "@/lib/adminApi";
import { createAdminClient } from "@/lib/supabase/admin";
import { PUBLIC_MODEL_TIERS, isModelTierId } from "@/lib/publicModelTiers";

export async function GET() {
  const auth = await authorizeAdminApi();
  if ("response" in auth) return auth.response;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("generations")
    .select("id,user_id,model_tier,aspect_ratio,cost_credits,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("Admin generations query failed", { code: error.code });
    return adminApiError();
  }
  const userIds = [...new Set((data ?? []).map((item) => item.user_id))];
  const profiles = userIds.length
    ? await admin.from("profiles").select("id,email").in("id", userIds)
    : { data: [], error: null };
  if (profiles.error) return adminApiError();
  const emails = new Map((profiles.data ?? []).map((item) => [item.id, item.email]));
  const labels = new Map(PUBLIC_MODEL_TIERS.map((tier) => [tier.id, tier.label]));

  return NextResponse.json({
    success: true,
    generations: (data ?? []).map((item) => ({
      id: item.id,
      email: emails.get(item.user_id) ?? "未知用户",
      modelLabel: isModelTierId(item.model_tier)
        ? labels.get(item.model_tier)
        : "未知模型",
      aspectRatio: item.aspect_ratio,
      costCredits: item.cost_credits,
      createdAt: item.created_at,
    })),
  });
}
