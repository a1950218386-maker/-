const packages = [
  { name: "体验包", credits: 50, price: 5, usage: "约可生成 12 张 2K，或 10 张 4K" },
  { name: "标准包", credits: 200, price: 20, usage: "约可生成 50 张 2K，或 40 张 4K" },
  { name: "专业包", credits: 500, price: 50, usage: "约可生成 125 张 2K，或 100 张 4K" },
];

export default function PricingPage() {
  return (
    <div className="bg-slate-50/70 py-12 sm:py-16">
      <div className="page-shell">
        <div className="mx-auto max-w-2xl text-center">
          <p className="section-kicker">清晰透明的生成成本</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">积分与套餐</h1>
          <p className="mt-4 text-slate-600">Suda 换装 2K 为 4 积分 / 张，Suda 换装 4K 为 5 积分 / 张。仅按成功生成的图片计费，试运营期间请联系管理员人工充值。</p>
        </div>

        <div className="mx-auto mt-10 grid max-w-5xl gap-5 md:grid-cols-3">
          {packages.map((item) => (
            <article key={item.name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-slate-900">{item.name}</h2>
              <p className="mt-5 text-3xl font-semibold text-slate-950">{item.credits}<span className="ml-1 text-sm font-medium text-slate-500">积分</span></p>
              <p className="mt-2 text-xl font-semibold text-indigo-600">¥{item.price}</p>
              <p className="mt-5 border-t border-slate-100 pt-5 text-sm leading-6 text-slate-500">{item.usage}</p>
              <div className="mt-6 flex h-11 w-full items-center justify-center rounded-xl bg-slate-100 text-sm font-medium text-slate-500">联系管理员充值</div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
