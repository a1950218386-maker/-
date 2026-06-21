import Link from "next/link";

const benefits = [
  {
    index: "01",
    title: "保留模特真实感",
    description: "以模特原图为基础，生成自然的穿着效果与面料细节。",
  },
  {
    index: "02",
    title: "适配多种商品",
    description: "覆盖服装、鞋履、箱包和配饰，满足电商视觉生产需求。",
  },
  {
    index: "03",
    title: "快速产出成片",
    description: "无需重新搭景拍摄，用简单素材快速获得可用商品图。",
  },
];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-2">
      <path d="M4 10h12M11 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <section className="overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="page-shell grid min-h-[670px] items-center gap-14 py-20 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
          <div>
            <div className="eyebrow">
              <span className="size-1.5 rounded-full bg-indigo-500" />
              Suda 换装工作台
            </div>
            <h1 className="mt-7 max-w-3xl text-5xl font-semibold leading-[1.08] tracking-[-0.045em] text-slate-950 sm:text-6xl lg:text-7xl">
              一次上传，
              <span className="block text-indigo-600">让商品自然上身。</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              上传模特图与产品图，AI 自动完成换装。更少的拍摄成本，更快地产出服装、鞋包与配饰商品图。
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Link href="/studio" className="primary-button">
                开始生成
                <ArrowIcon />
              </Link>
              <a href="#workflow" className="secondary-button">了解工作流程</a>
            </div>
            <p className="mt-5 text-sm text-slate-500">登录后按成功生成张数扣除积分 · 上传图片仅用于完成换装生成</p>
          </div>

          <div className="relative mx-auto w-full max-w-[590px]">
            <div className="absolute -inset-10 -z-10 rounded-full bg-indigo-100/70 blur-3xl" />
            <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-3 shadow-[0_28px_80px_-28px_rgba(15,23,42,0.25)] sm:p-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">快速开始</p>
                    <p className="mt-1 text-xs text-slate-500">准备两张图片即可生成</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">AI Ready</span>
                </div>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <div className="upload-placeholder">
                    <span className="upload-plus">+</span>
                    <p className="mt-4 text-sm font-medium text-slate-800">上传模特图</p>
                    <p className="mt-1 text-xs text-slate-400">JPG、PNG 或 WebP</p>
                  </div>
                  <div className="upload-placeholder">
                    <span className="upload-plus">+</span>
                    <p className="mt-4 text-sm font-medium text-slate-800">上传产品图</p>
                    <p className="mt-1 text-xs text-slate-400">建议使用平铺或白底图</p>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-400">描述你想要的换装效果…</div>
                <Link href="/studio" className="mt-4 flex h-12 items-center justify-center rounded-xl bg-slate-950 text-sm font-semibold text-white transition hover:bg-indigo-600">
                  进入完整工作台
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="workflow" className="bg-slate-50 py-20 sm:py-24">
        <div className="page-shell">
          <div className="max-w-2xl">
            <p className="section-kicker">为什么选择我们</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">从原始素材到电商成片，只需几分钟</h2>
          </div>
          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 md:grid-cols-3">
            {benefits.map((benefit) => (
              <article key={benefit.index} className="bg-white p-7 sm:p-8">
                <span className="text-sm font-semibold text-indigo-600">{benefit.index}</span>
                <h3 className="mt-10 text-xl font-semibold text-slate-950">{benefit.title}</h3>
                <p className="mt-3 leading-7 text-slate-600">{benefit.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
