"use client";

export type GeneratedImage = {
  id: string;
  imageUrl: string;
  modelTier: "suda-tryon-2k" | "suda-tryon-4k";
  modelLabel: string;
  costCredits: number;
  aspectRatio: string;
  style: string;
  promptMode: "preset" | "custom";
  presetLabel?: string;
  userPrompt?: string;
  createdAt: string;
};

type ResultPanelProps = {
  results: GeneratedImage[];
  runningJobCount: number;
  error?: string;
  notice?: string;
  canGenerate: boolean;
  disabledReason?: string;
  onGenerate: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
};

function formatCreatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function triggerDownload(url: string, filename: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

async function downloadImage(result: GeneratedImage) {
  const filename = `ai-try-on-${result.id}.png`;
  if (result.imageUrl.startsWith("data:")) {
    triggerDownload(result.imageUrl, filename);
    return;
  }

  try {
    const response = await fetch(result.imageUrl);
    if (!response.ok) throw new Error("Download request failed");
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, filename);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  } catch {
    window.open(result.imageUrl, "_blank", "noopener,noreferrer");
  }
}

function ResultCard({
  result,
  onRemove,
}: {
  result: GeneratedImage;
  onRemove: (id: string) => void;
}) {
  const modeLabel = result.promptMode === "preset"
    ? result.presetLabel || "电商智能换装"
    : "自定义输入";

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <a
        href={result.imageUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative block aspect-[3/4] overflow-hidden bg-white"
        aria-label="预览生成图片"
      >
        {/* 结果可能是 data URL 或第三方远程 URL，使用原生图片避免优化限制。 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={result.imageUrl}
          alt="AI 模特换装生成结果"
          className="h-full w-full object-contain opacity-100"
        />
        <span className="absolute bottom-2 right-2 rounded-lg bg-slate-950/75 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">点击预览</span>
      </a>

      <div className="p-3.5">
        <div className="space-y-1.5 text-xs text-slate-500">
          <div className="flex items-center justify-between gap-3">
            <span>{formatCreatedAt(result.createdAt)}</span>
            <span>{result.aspectRatio}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="truncate font-medium text-slate-700">{result.modelLabel}</p>
            <span>{result.costCredits} 积分</span>
          </div>
          <p className="truncate">{modeLabel}</p>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <a
            href={result.imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 items-center justify-center rounded-lg border border-slate-200 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            预览
          </a>
          <button
            type="button"
            onClick={() => void downloadImage(result)}
            className="h-9 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            下载
          </button>
          <button
            type="button"
            onClick={() => onRemove(result.id)}
            className="h-9 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            删除
          </button>
        </div>
      </div>
    </article>
  );
}

export function ResultPanel({
  results,
  runningJobCount,
  error,
  notice,
  canGenerate,
  disabledReason,
  onGenerate,
  onRemove,
  onClear,
}: ResultPanelProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="font-semibold text-slate-900">生成结果</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{results.length} 张</span>
          {runningJobCount > 0 && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">{runningJobCount} 个任务运行中</span>
          )}
        </div>
        <button
          type="button"
          disabled={!results.length}
          onClick={onClear}
          className="text-xs font-medium text-slate-500 transition hover:text-rose-600 disabled:cursor-not-allowed disabled:text-slate-300"
        >
          清空本次结果
        </button>
      </div>

      <div className="min-h-[500px] bg-slate-50/70 p-4">
        {runningJobCount > 0 && (
          <div role="status" className="mb-4 flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
            <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
            当前有 {runningJobCount} 个任务生成中
          </div>
        )}

        {results.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            {results.map((result) => (
              <ResultCard key={result.id} result={result} onRemove={onRemove} />
            ))}
          </div>
        ) : runningJobCount === 0 ? (
          <div className="grid min-h-[460px] place-items-center text-center">
            <div className="max-w-xs">
              <span className="mx-auto grid size-16 place-items-center rounded-2xl border border-slate-200 bg-white text-2xl text-indigo-600 shadow-sm">✦</span>
              <p className="mt-5 font-medium text-slate-700">生成结果会显示在这里</p>
              <p className="mt-2 text-sm leading-6 text-slate-400">上传模特图和产品平铺图后即可开始生成。</p>
            </div>
          </div>
        ) : (
          <div className="grid min-h-[380px] place-items-center text-center text-sm text-slate-500">
            新结果生成后会自动出现在这里
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 p-5">
        {notice && (
          <div role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-700">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-700">
            {error}
          </div>
        )}
        <button
          type="button"
          disabled={!canGenerate}
          onClick={onGenerate}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 enabled:bg-slate-950 enabled:text-white enabled:hover:bg-indigo-600"
        >
          {canGenerate ? "开始生成" : disabledReason || "暂不可生成"}
        </button>
        {runningJobCount > 0 && (
          <p className="mt-2 text-center text-xs font-medium text-indigo-600">当前有 {runningJobCount} 个任务生成中，可继续创建新批次</p>
        )}
        <p className="mt-3 text-center text-xs leading-5 text-slate-400">生成即代表你确认拥有所上传图片的使用权与人物授权</p>
      </div>
    </div>
  );
}
