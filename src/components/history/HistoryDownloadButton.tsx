"use client";

import { useState } from "react";

function getDownloadFilename(response: Response, id: string) {
  const disposition = response.headers.get("content-disposition");
  const match = disposition?.match(/filename="?([^";]+)"?/i);
  return match?.[1] || `suda-try-on-${id}.png`;
}

export function HistoryDownloadButton({ id }: { id: string }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  async function handleDownload() {
    if (downloading) return;
    setDownloading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/history/${id}/download`,
      );
      if (!response.ok) throw new Error("download failed");

      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = getDownloadFilename(response, id);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      setError("下载失败，请稍后重试");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <button
        type="button"
        onClick={handleDownload}
        disabled={downloading}
        className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-wait disabled:opacity-70"
      >
        {downloading ? (
          <span className="size-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" aria-hidden="true" />
        ) : null}
        {downloading ? "下载中..." : "下载"}
      </button>
      {error ? <p role="alert" className="mt-1 text-center text-xs text-rose-600">{error}</p> : null}
    </div>
  );
}
