import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="page-shell flex flex-col gap-5 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-slate-950 text-[10px] font-bold text-white">S</span>
          <span>© 2026 Suda 换装工作台</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/studio" className="transition hover:text-slate-950">生成工作台</Link>
          <span>请确保拥有上传图片的使用权</span>
        </div>
      </div>
    </footer>
  );
}
