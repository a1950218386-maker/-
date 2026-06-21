import { NextResponse } from "next/server";
import { authorizeAdminApi, adminApiError } from "@/lib/adminApi";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const auth = await authorizeAdminApi();
  if ("response" in auth) return auth.response;

  let body: { email?: unknown; amount?: unknown; reason?: unknown };
  try {
    body = await request.json();
  } catch {
    return adminApiError("请求格式不正确", 400);
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const amount = typeof body.amount === "number" ? body.amount : Number.NaN;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!email || !email.includes("@")) return adminApiError("请输入有效用户邮箱", 400);
  if (!Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > 1_000_000) {
    return adminApiError("积分数量必须是非零整数，且绝对值不超过 1000000", 400);
  }
  if (!reason || reason.length > 500) return adminApiError("请输入 1-500 字的备注", 400);

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("admin_adjust_credits", {
    p_email: email,
    p_amount: amount,
    p_reason: reason,
  });
  if (error) {
    if (error.message.includes("USER_NOT_FOUND")) return adminApiError("未找到该用户", 404);
    if (error.message.includes("INSUFFICIENT_CREDITS")) return adminApiError("用户余额不足，不能扣成负数", 409);
    console.error("Admin credit adjustment failed", { code: error.code });
    return adminApiError("积分调整失败，请稍后重试", 500);
  }
  const result = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({
    success: true,
    user: {
      email: result?.email ?? email,
      credits: result?.credits,
    },
  });
}
