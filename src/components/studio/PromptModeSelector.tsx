"use client";

export type StudioPromptMode = "preset" | "custom";

type PromptModeSelectorProps = {
  mode: StudioPromptMode;
  userPrompt: string;
  onModeChange: (mode: StudioPromptMode) => void;
  onUserPromptChange: (value: string) => void;
};

const modes: Array<{ value: StudioPromptMode; label: string }> = [
  { value: "preset", label: "电商智能换装" },
  { value: "custom", label: "自定义输入" },
];

export function PromptModeSelector({
  mode,
  userPrompt,
  onModeChange,
  onUserPromptChange,
}: PromptModeSelectorProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-slate-900">生成模式</h2>
        <p className="mt-1 text-xs leading-5 text-slate-400">选择自动生成，或填写自己的具体要求</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="group" aria-label="生成模式">
        {modes.map((item) => {
          const isActive = mode === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => onModeChange(item.value)}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 ${
                isActive
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {mode === "preset" ? (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-sm text-indigo-600 shadow-sm">✦</span>
          <div>
            <p className="text-sm font-medium text-slate-800">电商智能换装</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">系统将自动使用电商智能换装提示词生成结果</p>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <label htmlFor="custom-prompt" className="text-sm font-medium text-slate-700">生成要求</label>
          <textarea
            id="custom-prompt"
            value={userPrompt}
            onChange={(event) => onUserPromptChange(event.currentTarget.value)}
            rows={5}
            maxLength={1000}
            placeholder="例如：保持模特姿势和背景不变，完整呈现服装版型与面料细节…"
            className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-3 focus:ring-indigo-100"
          />
          <p className="mt-2 text-right text-xs text-slate-400">{userPrompt.length} / 1000</p>
        </div>
      )}
    </div>
  );
}
