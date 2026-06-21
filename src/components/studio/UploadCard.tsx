"use client";

import { useId, useRef, useState } from "react";
import { ErrorMessage } from "./ErrorMessage";
import { ImagePreview, type UploadedImage } from "./ImagePreview";

type UploadCardProps = {
  inputName: string;
  title: string;
  hint: string;
  images: UploadedImage[];
  onFilesSelected: (files: File[]) => void;
  onRemove: (id: string) => void;
  error?: string;
  required?: boolean;
  maxFiles?: number;
  compact?: boolean;
};

const acceptedTypes = "image/jpeg,image/png,image/webp";

export function UploadCard({
  inputName,
  title,
  hint,
  images,
  onFilesSelected,
  onRemove,
  error,
  required = false,
  maxFiles = 1,
  compact = false,
}: UploadCardProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const canAddMore = images.length < maxFiles;

  const acceptFiles = (files: FileList | null) => {
    if (!files?.length) return;
    onFilesSelected(Array.from(files));
    if (inputRef.current) inputRef.current.value = "";
  };

  const uploader = canAddMore ? (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        event.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        acceptFiles(event.dataTransfer.files);
      }}
      className={`grid place-items-stretch rounded-xl border border-dashed text-center transition focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2 ${
        compact ? "aspect-square min-h-28" : "min-h-44"
      } ${isDragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/60"}`}
    >
      <input
        ref={inputRef}
        id={inputId}
        name={inputName}
        data-testid={`${inputName}-input`}
        type="file"
        accept={acceptedTypes}
        multiple={maxFiles > 1}
        className="sr-only"
        onChange={(event) => acceptFiles(event.currentTarget.files)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="h-full w-full cursor-pointer p-5 focus:outline-none"
        aria-label={`上传${title}`}
      >
        <span className="mx-auto grid size-11 place-items-center rounded-full border border-slate-200 bg-white text-xl text-slate-500 shadow-sm">+</span>
        <span className="mt-4 block text-sm font-medium text-slate-700">点击或拖拽上传</span>
        {!compact && <span className="mt-1.5 block text-xs leading-5 text-slate-400">JPG、PNG、WebP · 单张最大 10MB</span>}
      </button>
    </div>
  ) : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-400">{hint}</p>
        </div>
        <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-medium ${required ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-500"}`}>
          {required ? "必填" : `${images.length} / ${maxFiles}`}
        </span>
      </div>

      {compact ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {images.map((image) => <ImagePreview key={image.id} image={image} onRemove={onRemove} compact />)}
          {uploader}
        </div>
      ) : (
        <div className="mt-4">
          {images[0] ? <ImagePreview image={images[0]} onRemove={onRemove} /> : uploader}
        </div>
      )}

      <ErrorMessage message={error} />
    </div>
  );
}
