"use client";

import { useEffect, useState } from "react";
import { HistoryDownloadButton } from "@/components/history/HistoryDownloadButton";

export function HistoryPreviewButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  async function openPreview() {
    setPreviewLoading(true);
    setPreviewError(false);
    setPreviewUrl("");
    setOpen(true);
    try {
      const response = await fetch(`/api/history/${id}/preview`);
      const data = await response.json();
      if (!response.ok || !data.originalImageUrl) throw new Error("preview failed");
      setPreviewUrl(data.originalImageUrl);
    } catch {
      setPreviewLoading(false);
      setPreviewError(true);
    }
  }

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => void openPreview()}
        className="flex h-9 flex-1 items-center justify-center rounded-lg border border-slate-200 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
      >
        预览
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="查看原始生成图"
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4 sm:p-8"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative flex max-h-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">原始生成图</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                关闭
              </button>
            </div>
            <div className="relative grid min-h-64 min-w-72 place-items-center bg-slate-950 sm:min-h-[50vh] sm:min-w-[50vw]">
              {previewLoading ? (
                <div className="flex flex-col items-center gap-3 text-sm text-white/80">
                  <span className="size-7 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                  <span>正在加载原图...</span>
                </div>
              ) : null}
              {previewError ? (
                <p role="alert" className="px-6 text-center text-sm text-rose-200">
                  原图加载失败，请稍后重试
                </p>
              ) : null}
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="原始换装生成结果"
                  onLoad={() => setPreviewLoading(false)}
                  onError={() => {
                    setPreviewLoading(false);
                    setPreviewError(true);
                  }}
                  className={`min-h-0 max-h-[calc(100vh-12rem)] w-auto max-w-full object-contain ${previewLoading || previewError ? "hidden" : "block"}`}
                />
              ) : null}
            </div>
            <div className="flex justify-end border-t border-slate-200 p-3">
              <div className="w-32">
                <HistoryDownloadButton id={id} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
