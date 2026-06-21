"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ configured }: { configured: boolean }) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!configured) {
      setError("请先配置 Supabase 环境变量。");
      return;
    }

    setLoading(true);
    setError(undefined);
    setMessage(undefined);

    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/studio`;
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      });

      if (signInError) throw signInError;
      setMessage("登录链接已发送，请前往邮箱查收。链接使用后会自动进入工作台。");
    } catch {
      setError("登录邮件发送失败，请检查邮箱或稍后重试。");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-7 space-y-4">
      <div>
        <label htmlFor="login-email" className="text-sm font-medium text-slate-700">邮箱地址</label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@example.com"
          className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      </div>
      <button
        type="submit"
        disabled={loading || !configured}
        className="h-12 w-full rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {loading ? "正在发送…" : "发送登录链接"}
      </button>
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-700">{message}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700">{error}</p>}
      <p className="text-center text-xs leading-5 text-slate-400">无需密码。我们会向你的邮箱发送一次性安全登录链接。</p>
    </form>
  );
}
