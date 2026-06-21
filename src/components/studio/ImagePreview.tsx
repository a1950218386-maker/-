export type UploadedImage = {
  id: string;
  file: File;
  previewUrl: string;
};

type ImagePreviewProps = {
  image: UploadedImage;
  onRemove: (id: string) => void;
  compact?: boolean;
};

export function ImagePreview({ image, onRemove, compact = false }: ImagePreviewProps) {
  return (
    <div className={`group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${compact ? "aspect-square" : "min-h-44"}`}>
      {/* 本地上传使用 blob URL，原生 img 比图片优化管线更可靠。 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.previewUrl}
        alt={`${image.file.name} 预览`}
        className="absolute inset-0 h-full w-full object-contain"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent px-3 pb-3 pt-10">
        <p className="truncate pr-9 text-xs font-medium text-white">{image.file.name}</p>
      </div>
      <button
        type="button"
        onClick={() => onRemove(image.id)}
        aria-label={`删除 ${image.file.name}`}
        className="absolute right-2 top-2 grid size-8 place-items-center rounded-lg bg-slate-950/75 text-white shadow-sm backdrop-blur transition hover:bg-rose-600 focus:outline-none focus:ring-2 focus:ring-white"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-none stroke-current stroke-2">
          <path d="M6 6l8 8M14 6l-8 8" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
