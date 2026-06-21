import Link from "next/link";
import { AccountMenu } from "@/components/auth/AccountMenu";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/adminAuth";

export async function Header() {
  let account: { email: string; credits: number; isAdmin: boolean } | null = null;

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("credits")
        .eq("id", user.id)
        .maybeSingle();
      account = {
        email: user.email,
        credits: profile?.credits ?? 0,
        isAdmin: isAdminEmail(user.email),
      };
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="page-shell flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-3" aria-label="Suda 换装工作台首页">
          <span className="grid size-9 place-items-center rounded-xl bg-slate-950 text-sm font-bold text-white">S</span>
          <span className="hidden text-sm font-semibold tracking-tight text-slate-950 sm:inline">Suda 换装工作台</span>
        </Link>
        <nav aria-label="主导航" className="flex items-center gap-1 sm:gap-2">
          <Link href="/" className="nav-link">首页</Link>
          <Link href="/studio" className="nav-link">工作台</Link>
          <Link href="/history" className="nav-link">历史</Link>
          <Link href="/pricing" className="nav-link">价格</Link>
          {account?.isAdmin ? <Link href="/admin" className="nav-link">后台</Link> : null}
          {account ? (
            <AccountMenu email={account.email} credits={account.credits} />
          ) : (
            <Link href="/login" className="ml-1 rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600">登录</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
