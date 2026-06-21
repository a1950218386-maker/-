"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function AccountMenu({ email, credits }: { email: string; credits: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const signOut = async () => {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="ml-1 flex items-center gap-1 border-l border-slate-200 pl-2 sm:ml-2 sm:gap-2 sm:pl-3">
      <div className="max-w-44 text-right">
        <p className="hidden truncate text-xs font-medium text-slate-700 xl:block">{email}</p>
        <p className="text-xs text-indigo-600">{credits} 积分</p>
      </div>
      <button type="button" disabled={loading} onClick={() => void signOut()} className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
        {loading ? "退出中" : "退出"}
      </button>
    </div>
  );
}
