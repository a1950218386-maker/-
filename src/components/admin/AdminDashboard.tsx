"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type AdminUser = {
  id: string;
  email: string;
  credits: number;
  createdAt: string;
  generationCount: number;
  lastGeneratedAt: string | null;
};
type Transaction = {
  id: string;
  email: string;
  type: string;
  amount: number;
  reason: string | null;
  createdAt: string;
};
type Generation = {
  id: string;
  email: string;
  modelLabel: string;
  aspectRatio: string | null;
  costCredits: number;
  createdAt: string;
};

function formatTime(value: string | null) {
  if (!value) return "暂无";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

async function readJson(response: Response) {
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || "后台请求失败");
  return data;
}

export function AdminDashboard() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [operation, setOperation] = useState<"add" | "deduct">("add");

  const loadData = useCallback(async (query = "") => {
    setLoading(true);
    setError("");
    try {
      const [usersData, transactionsData, generationsData] = await Promise.all([
        fetch(`/api/admin/users${query ? `?q=${encodeURIComponent(query)}` : ""}`).then(readJson),
        fetch("/api/admin/transactions").then(readJson),
        fetch("/api/admin/generations").then(readJson),
      ]);
      setUsers(usersData.users);
      setTransactions(transactionsData.transactions);
      setGenerations(generationsData.generations);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "后台数据读取失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  async function adjustCredits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const quantity = Number(form.get("amount"));
    const amount = operation === "deduct" ? -Math.abs(quantity) : Math.abs(quantity);
    setSubmitting(true);
    setMessage("");
    try {
      const data = await fetch("/api/admin/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          amount,
          reason: form.get("reason"),
        }),
      }).then(readJson);
      setMessage(`调整成功，${data.user.email} 当前余额 ${data.user.credits} 积分`);
      formElement.reset();
      await loadData(search);
    } catch (submitError) {
      setMessage(submitError instanceof Error ? submitError.message : "积分调整失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-950">手动调整积分</h2>
        <p className="mt-1 text-sm text-slate-500">每次操作都会写入积分流水，扣积分不会让余额变成负数。</p>
        <form onSubmit={adjustCredits} className="mt-5 grid gap-3 lg:grid-cols-[1.3fr_0.7fr_0.7fr_1.5fr_auto]">
          <input name="email" type="email" required placeholder="用户邮箱" className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" />
          <select value={operation} onChange={(event) => setOperation(event.target.value as "add" | "deduct")} className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400">
            <option value="add">加积分</option>
            <option value="deduct">扣积分</option>
          </select>
          <input name="amount" type="number" min="1" max="1000000" step="1" required placeholder="积分数量" className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" />
          <input name="reason" maxLength={500} required placeholder="备注原因" className="h-11 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" />
          <button disabled={submitting} className="h-11 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white hover:bg-indigo-600 disabled:opacity-60">{submitting ? "处理中..." : "确认调整"}</button>
        </form>
        {message ? <p role="status" className="mt-3 text-sm text-indigo-700">{message}</p> : null}
      </section>

      {error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div> : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-semibold text-slate-950">用户列表</h2><p className="text-sm text-slate-500">最多显示 200 位用户</p></div>
          <form onSubmit={(event) => { event.preventDefault(); void loadData(search); }} className="flex gap-2">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="按邮箱搜索" className="h-10 rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" />
            <button className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50">搜索</button>
          </form>
        </div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="py-3">邮箱</th><th>积分</th><th>注册时间</th><th>最近生成</th><th>生成次数</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-b border-slate-100"><td className="py-3 font-medium text-slate-800">{user.email}</td><td>{user.credits}</td><td>{formatTime(user.createdAt)}</td><td>{formatTime(user.lastGeneratedAt)}</td><td>{user.generationCount}</td></tr>)}</tbody></table></div>
        {loading ? <p className="py-6 text-center text-sm text-slate-500">正在加载后台数据...</p> : null}
      </section>

      <div className="grid gap-8 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold text-slate-950">最近积分流水</h2><div className="mt-4 max-h-[520px] overflow-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-white text-xs text-slate-500"><tr><th className="py-2">用户</th><th>变化</th><th>类型 / 原因</th><th>时间</th></tr></thead><tbody>{transactions.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="py-3">{item.email}</td><td className={item.amount >= 0 ? "font-semibold text-emerald-600" : "font-semibold text-rose-600"}>{item.amount > 0 ? "+" : ""}{item.amount}</td><td><p>{item.type}</p><p className="max-w-52 truncate text-xs text-slate-400">{item.reason || "—"}</p></td><td className="text-xs text-slate-500">{formatTime(item.createdAt)}</td></tr>)}</tbody></table></div></section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-semibold text-slate-950">最近生成记录</h2><div className="mt-4 max-h-[520px] overflow-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="sticky top-0 bg-white text-xs text-slate-500"><tr><th className="py-2">用户</th><th>模型</th><th>消耗</th><th>时间</th></tr></thead><tbody>{generations.map((item) => <tr key={item.id} className="border-t border-slate-100"><td className="py-3">{item.email}</td><td>{item.modelLabel}</td><td>{item.costCredits} 积分</td><td className="text-xs text-slate-500">{formatTime(item.createdAt)}</td></tr>)}</tbody></table></div></section>
      </div>
    </div>
  );
}
