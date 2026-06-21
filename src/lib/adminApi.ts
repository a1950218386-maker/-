import "server-only";

import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/adminAuth";

export async function authorizeAdminApi() {
  const session = await getAdminSession();
  if (!session.authorized) {
    return {
      response: NextResponse.json(
        { success: false, error: session.error },
        { status: session.status },
      ),
    };
  }
  return { session };
}

export function adminApiError(message = "后台数据读取失败", status = 500) {
  return NextResponse.json({ success: false, error: message }, { status });
}
