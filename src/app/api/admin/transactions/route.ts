import { NextResponse } from "next/server";
import { authorizeAdminApi, adminApiError } from "@/lib/adminApi";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const auth = await authorizeAdminApi();
  if ("response" in auth) return auth.response;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("credit_transactions")
    .select("id,user_id,type,amount,reason,created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("Admin transactions query failed", { code: error.code });
    return adminApiError();
  }
  const userIds = [...new Set((data ?? []).map((item) => item.user_id))];
  const profiles = userIds.length
    ? await admin.from("profiles").select("id,email").in("id", userIds)
    : { data: [], error: null };
  if (profiles.error) return adminApiError();
  const emails = new Map((profiles.data ?? []).map((item) => [item.id, item.email]));

  return NextResponse.json({
    success: true,
    transactions: (data ?? []).map((item) => ({
      id: item.id,
      email: emails.get(item.user_id) ?? "未知用户",
      type: item.type,
      amount: item.amount,
      reason: item.reason,
      createdAt: item.created_at,
    })),
  });
}
