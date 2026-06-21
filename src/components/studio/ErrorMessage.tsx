type ErrorMessageProps = {
  message?: string;
};

export function ErrorMessage({ message }: ErrorMessageProps) {
  if (!message) return null;

  return (
    <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm leading-5 text-rose-700">
      <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 fill-none stroke-current stroke-[1.8]">
        <circle cx="10" cy="10" r="7.5" />
        <path d="M10 6.5v4M10 13.5h.01" strokeLinecap="round" />
      </svg>
      <span>{message}</span>
    </div>
  );
}
