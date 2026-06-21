import { HistoryDownloadButton } from "@/components/history/HistoryDownloadButton";
import { HistoryPreviewButton } from "@/components/history/HistoryPreviewButton";

export type GenerationHistoryRecord = {
  id: string;
  model_tier: "suda-tryon-2k" | "suda-tryon-4k";
  model_label: string;
  cost_credits: number;
  aspect_ratio: string | null;
  created_at: string;
};

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function HistoryGrid({
  records,
  errorMessage,
}: {
  records: GenerationHistoryRecord[];
  errorMessage?: string;
}) {
  if (errorMessage) {
    return (
      <div role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-5 text-sm leading-6 text-rose-700">
        {errorMessage}
      </div>
    );
  }

  if (!records.length) {
    return (
      <div className="mt-8 grid min-h-72 place-items-center rounded-2xl border border-dashed border-slate-200 bg-white text-center">
        <div>
          <p className="font-medium text-slate-700">还没有生成历史</p>
          <p className="mt-2 text-sm text-slate-400">成功生成的图片会自动保存在你的账户中。</p>
        </div>
      </div>
    );
  }

  return (
    <section className="mt-8">
      <p className="text-sm text-slate-500">共 {records.length} 条生成记录</p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {records.map((record) => (
          <article key={record.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="block aspect-[3/4] bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/history/${record.id}/image?variant=thumbnail`}
                alt="历史换装生成结果"
                loading="lazy"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="space-y-2 p-4 text-sm">
              <p className="font-semibold text-slate-900">{record.model_label}</p>
              <div className="flex justify-between text-xs text-slate-500">
                <span>{record.aspect_ratio || "—"}</span>
                <span>{record.cost_credits} 积分</span>
              </div>
              <p className="text-xs text-slate-400">{formatTime(record.created_at)}</p>
              <div className="flex gap-2 pt-1">
                <HistoryPreviewButton id={record.id} />
                <HistoryDownloadButton id={record.id} />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
