import { NextResponse } from "next/server";
import { authorizeAdminApi, adminApiError } from "@/lib/adminApi";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const auth = await authorizeAdminApi();
  if ("response" in auth) return auth.response;

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const admin = createAdminClient();
  let profilesQuery = admin
    .from("profiles")
    .select("id,email,credits,created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (query) profilesQuery = profilesQuery.ilike("email", `%${query}%`);

  const [profilesResult, generationsResult] = await Promise.all([
    profilesQuery,
    admin
      .from("generations")
      .select("user_id,created_at")
      .order("created_at", { ascending: false })
      .limit(10000),
  ]);
  if (profilesResult.error || generationsResult.error) {
    console.error("Admin users query failed", {
      profilesCode: profilesResult.error?.code,
      generationsCode: generationsResult.error?.code,
    });
    return adminApiError();
  }

  const usage = new Map<string, { count: number; latest: string | null }>();
  for (const generation of generationsResult.data ?? []) {
    const current = usage.get(generation.user_id) ?? { count: 0, latest: null };
    current.count += 1;
    if (!current.latest) current.latest = generation.created_at;
    usage.set(generation.user_id, current);
  }

  return NextResponse.json({
    success: true,
    users: (profilesResult.data ?? []).map((profile) => ({
      id: profile.id,
      email: profile.email ?? "未设置邮箱",
      credits: profile.credits,
      createdAt: profile.created_at,
      generationCount: usage.get(profile.id)?.count ?? 0,
      lastGeneratedAt: usage.get(profile.id)?.latest ?? null,
    })),
  });
}
