import "server-only";

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export function getAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,;\n]/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email?: string | null) {
  return Boolean(email && getAdminEmails().includes(email.trim().toLowerCase()));
}

export async function getAdminSession() {
  if (!isSupabaseConfigured()) {
    return { authorized: false as const, status: 503, error: "账户服务尚未配置" };
  }

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { authorized: false as const, status: 401, error: "请先登录" };
  }
  if (!isAdminEmail(user.email)) {
    return { authorized: false as const, status: 403, error: "无权限访问" };
  }
  return { authorized: true as const, user };
}
