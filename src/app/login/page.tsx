import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "登录",
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="grid min-h-[calc(100vh-8rem)] place-items-center bg-slate-50/70 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-xl text-indigo-600">✦</span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-950">登录 Suda 换装工作台</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">登录后即可查看积分、生成图片和保存个人生成历史。</p>
        {!configured && (
          <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-700">
            Supabase 尚未配置。请先按照 `.env.example` 补充环境变量。
          </p>
        )}
        <LoginForm configured={configured} />
      </div>
    </div>
  );
}
