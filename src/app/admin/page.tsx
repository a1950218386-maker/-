import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { getAdminSession } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session.authorized) {
    return (
      <div className="page-shell py-20">
        <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-950">无权限访问</h1>
          <p className="mt-3 text-sm text-rose-700">此页面仅限管理员账号使用。</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50/70 py-10 sm:py-14">
      <div className="page-shell">
        <p className="section-kicker">ADMIN CONSOLE</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">运营管理后台</h1>
        <p className="mt-2 text-sm text-slate-500">人工调整积分，并查看用户、积分流水和生成使用情况。</p>
        <div className="mt-8"><AdminDashboard /></div>
      </div>
    </div>
  );
}
