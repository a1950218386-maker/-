"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCard } from "./UploadCard";
import type { UploadedImage } from "./ImagePreview";
import { PromptModeSelector, type StudioPromptMode } from "./PromptModeSelector";
import {
  DEFAULT_MODEL_TIER,
  PUBLIC_MODEL_TIERS,
  type ModelTierId,
} from "@/lib/publicModelTiers";
import {
  ResultPanel,
  type GeneratedImage,
} from "./ResultPanel";

type UploadField = "model" | "product" | "details";
type UploadErrors = Partial<Record<UploadField, string>>;
type GenerationCount = 1 | 2 | 3 | 4;
type GenerationJob = {
  id: string;
  count: number;
  status: "running" | "partial" | "success" | "failed";
  startedAt: string;
  finishedAt?: string;
  successCount: number;
  failCount: number;
  reservedCredits: number;
};

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_UPLOAD_BYTES = 45 * 1024 * 1024;
const TOTAL_UPLOAD_ERROR = "上传图片总大小不能超过 45MB，请压缩图片或减少细节图。";

function validateFiles(files: File[]) {
  const valid: File[] = [];
  const messages: string[] = [];

  files.forEach((file) => {
    if (!ALLOWED_TYPES.has(file.type)) {
      messages.push(`“${file.name}”格式不支持，请上传 JPG、PNG 或 WebP 图片。`);
    } else if (file.size > MAX_FILE_BYTES) {
      messages.push(`“${file.name}”超过 10MB，请压缩后重新上传。`);
    } else {
      valid.push(file);
    }
  });

  return { valid, error: messages.join(" ") };
}

function getGenerationErrorMessage(error: string, errors: string[] = []) {
  if (
    error === "上传图片总大小不能超过 45MB" ||
    error === "上传文件过大或格式异常，请压缩图片后重试。"
  ) {
    return error;
  }
  if (error === "图片保存失败") return "图片保存失败，请稍后重试。";
  if (error === "历史记录保存失败") return "历史记录保存失败，请稍后重试。";
  if (error === "积分结算失败") return "积分结算失败，请联系管理员处理。";
  const summaries = [error, ...errors];
  if (summaries.some((summary) => summary.includes("该模型暂不可用"))) {
    return "该模型暂不可用，请更换模型后重试。";
  }
  if (error === "不支持的模型档位") return error;
  return "第三方生成服务暂时异常，请稍后重试。";
}

export function StudioWorkspace({ initialCredits }: { initialCredits: number }) {
  const router = useRouter();
  const [modelImage, setModelImage] = useState<UploadedImage | null>(null);
  const [productImage, setProductImage] = useState<UploadedImage | null>(null);
  const [detailImages, setDetailImages] = useState<UploadedImage[]>([]);
  const [errors, setErrors] = useState<UploadErrors>({});
  const [promptMode, setPromptMode] = useState<StudioPromptMode>("preset");
  const [userPrompt, setUserPrompt] = useState("");
  const [generationCount, setGenerationCount] = useState<GenerationCount>(1);
  const [selectedModelTier, setSelectedModelTier] = useState<ModelTierId>(
    DEFAULT_MODEL_TIER,
  );
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [results, setResults] = useState<GeneratedImage[]>([]);
  const [generationError, setGenerationError] = useState<string>();
  const [generationNotice, setGenerationNotice] = useState<string>();
  const [creditsBalance, setCreditsBalance] = useState(initialCredits);
  const previewUrlsRef = useRef(new Set<string>());
  const lastSubmitAtRef = useRef(0);

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.clear();
    };
  }, []);

  const createUploadedImage = (file: File): UploadedImage => {
    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.add(previewUrl);
    return {
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      previewUrl,
    };
  };

  const releasePreview = (image: UploadedImage | null | undefined) => {
    if (!image) return;
    URL.revokeObjectURL(image.previewUrl);
    previewUrlsRef.current.delete(image.previewUrl);
  };

  const setFieldError = (field: UploadField, message?: string) => {
    setErrors((current) => ({ ...current, [field]: message }));
  };

  const getCurrentUploadBytes = (options?: {
    model?: File | null;
    product?: File | null;
    details?: File[];
  }) => {
    const model = options?.model === undefined ? modelImage?.file : options.model;
    const product = options?.product === undefined ? productImage?.file : options.product;
    const details = options?.details ?? detailImages.map((image) => image.file);
    return (model?.size ?? 0) + (product?.size ?? 0) + details.reduce((sum, file) => sum + file.size, 0);
  };

  const handleSingleUpload = (field: "model" | "product", files: File[]) => {
    const { valid, error } = validateFiles(files.slice(0, 1));
    setFieldError(field, error);
    if (!valid[0]) return;
    const totalBytes = field === "model"
      ? getCurrentUploadBytes({ model: valid[0] })
      : getCurrentUploadBytes({ product: valid[0] });
    if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
      setFieldError(field, TOTAL_UPLOAD_ERROR);
      return;
    }

    const uploadedImage = createUploadedImage(valid[0]);
    if (field === "model") {
      releasePreview(modelImage);
      setModelImage(uploadedImage);
    } else {
      releasePreview(productImage);
      setProductImage(uploadedImage);
    }
    setGenerationError(undefined);
    setGenerationNotice(undefined);
  };

  const handleDetailUpload = (files: File[]) => {
    const remaining = 4 - detailImages.length;
    if (remaining <= 0) {
      setFieldError("details", "产品细节图最多上传 4 张，请先删除一张再添加。");
      return;
    }

    const overflow = files.length > remaining;
    const { valid, error } = validateFiles(files.slice(0, remaining));
    const messages = [error, overflow ? `本次最多还能添加 ${remaining} 张细节图。` : ""].filter(Boolean);
    const nextDetailFiles = [...detailImages.map((image) => image.file), ...valid];
    if (getCurrentUploadBytes({ details: nextDetailFiles }) > MAX_TOTAL_UPLOAD_BYTES) {
      setFieldError("details", [messages.join(" "), TOTAL_UPLOAD_ERROR].filter(Boolean).join(" "));
      return;
    }
    setFieldError("details", messages.join(" "));
    if (valid.length) setDetailImages((current) => [...current, ...valid.map(createUploadedImage)]);
  };

  const removeImage = (field: UploadField, id: string) => {
    if (field === "model" && modelImage?.id === id) {
      releasePreview(modelImage);
      setModelImage(null);
    } else if (field === "product" && productImage?.id === id) {
      releasePreview(productImage);
      setProductImage(null);
    } else if (field === "details") {
      setDetailImages((current) => {
        const removedImage = current.find((image) => image.id === id);
        releasePreview(removedImage);
        return current.filter((image) => image.id !== id);
      });
    }
    setFieldError(field, undefined);
    if (field !== "details") {
      setGenerationError(undefined);
      setGenerationNotice(undefined);
    }
  };

  const runningJobCount = jobs.filter((job) => job.status === "running").length;
  const runningReservedCredits = jobs
    .filter((job) => job.status === "running")
    .reduce((total, job) => total + job.reservedCredits, 0);
  const selectedTier = PUBLIC_MODEL_TIERS.find(
    (tier) => tier.id === selectedModelTier,
  ) ?? PUBLIC_MODEL_TIERS[1];
  const estimatedCredits = selectedTier.creditsPerImage * generationCount;
  const availableCredits = Math.max(0, creditsBalance - runningReservedCredits);
  const hasRequiredImages = Boolean(modelImage && productImage);
  const hasEnoughCredits = availableCredits >= estimatedCredits;
  const canGenerate = hasRequiredImages && hasEnoughCredits;

  const updateJob = (id: string, updates: Partial<GenerationJob>) => {
    setJobs((current) => current.map((job) => (
      job.id === id ? { ...job, ...updates } : job
    )));
  };

  const handleGenerate = async () => {
    if (!modelImage || !productImage) return;
    if (getCurrentUploadBytes() > MAX_TOTAL_UPLOAD_BYTES) {
      setGenerationError(TOTAL_UPLOAD_ERROR);
      return;
    }
    if (!hasEnoughCredits) {
      setGenerationError("积分不足，请联系管理员充值后再生成。");
      return;
    }
    const submittedAt = Date.now();
    if (submittedAt - lastSubmitAtRef.current < 500) return;
    lastSubmitAtRef.current = submittedAt;

    const jobId = crypto.randomUUID();
    const jobCount = generationCount;
    setJobs((current) => [{
      id: jobId,
      count: jobCount,
      status: "running",
      startedAt: new Date(submittedAt).toISOString(),
      successCount: 0,
      failCount: 0,
      reservedCredits: selectedTier.creditsPerImage * jobCount,
    }, ...current]);
    setGenerationError(undefined);
    setGenerationNotice(undefined);

    const formData = new FormData();
    formData.append("modelImage", modelImage.file);
    formData.append("productImage", productImage.file);
    detailImages.forEach((image) => formData.append("detailImages", image.file));
    formData.append("promptMode", promptMode);
    formData.append("userPrompt", promptMode === "custom" ? userPrompt : "");
    formData.append("modelTier", selectedModelTier);
    formData.append("aspectRatio", "3:4");
    formData.append("count", String(jobCount));

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as
        | {
            success: true;
            partial: boolean;
            images: Array<{ id: string; imageUrl: string; createdAt: string }>;
            modelTier: ModelTierId;
            modelLabel: string;
            creditsPerImage: number;
            costCredits: number;
            aspectRatio: string;
            style: string;
            promptMode: "preset" | "custom";
            presetLabel?: string;
            userPrompt?: string;
            errors: string[];
          }
        | { success: false; error: string; errors?: string[] };

      if (!response.ok || !data.success) {
        updateJob(jobId, {
          status: "failed",
          finishedAt: new Date().toISOString(),
          successCount: 0,
          failCount: data.success ? jobCount : data.errors?.length || jobCount,
        });
        const failureMessage = data.success
          ? "第三方生成服务暂时异常，请稍后重试。"
          : data.error === "积分不足"
            ? "积分不足，请联系管理员充值后再生成。"
            : data.error === "请先登录"
              ? "登录状态已失效，请重新登录。"
              : getGenerationErrorMessage(data.error, data.errors);
        setGenerationError(failureMessage);
        return;
      }

      const newResults: GeneratedImage[] = data.images.map((image) => ({
        ...image,
        modelTier: data.modelTier,
        modelLabel: data.modelLabel,
        costCredits: data.creditsPerImage,
        aspectRatio: data.aspectRatio,
        style: data.style,
        promptMode: data.promptMode,
        presetLabel: data.presetLabel,
        userPrompt: data.userPrompt,
      }));
      if (!newResults.length) {
        updateJob(jobId, {
          status: "failed",
          finishedAt: new Date().toISOString(),
          successCount: 0,
          failCount: jobCount,
        });
        setGenerationError("第三方生成服务暂时异常，请稍后重试。");
        return;
      }
      setResults((previous) => [...newResults, ...previous]);
      setCreditsBalance((current) => Math.max(0, current - data.costCredits));
      router.refresh();
      const failCount = Math.max(data.errors.length, jobCount - newResults.length);
      const jobStatus = data.partial || failCount > 0 ? "partial" : "success";
      updateJob(jobId, {
        status: jobStatus,
        finishedAt: new Date().toISOString(),
        successCount: newResults.length,
        failCount,
      });
      if (jobStatus === "partial") {
        setGenerationNotice(
          `本批次已生成 ${newResults.length} 张，${failCount} 张失败，消耗 ${data.costCredits} 积分。`,
        );
      } else {
        setGenerationNotice(
          `本批次已生成 ${newResults.length} 张，消耗 ${data.costCredits} 积分。`,
        );
      }
    } catch (error) {
      updateJob(jobId, {
        status: "failed",
        finishedAt: new Date().toISOString(),
        successCount: 0,
        failCount: jobCount,
      });
      void error;
      setGenerationError("第三方生成服务暂时异常，请稍后重试。");
    }
  };

  return (
    <div className="bg-slate-50/70 py-10 sm:py-14">
      <div className="page-shell">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="section-kicker">Suda 换装工作台</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-4xl">创建你的商品上身图</h1>
            <p className="mt-3 text-slate-600">上传模特与商品素材，生成可直接预览和管理的换装结果。</p>
          </div>
          <div className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">多图生成 · 结果画廊</div>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(390px,0.95fr)]">
          <section className="space-y-5" aria-label="生成设置">
            <div className="grid gap-5 md:grid-cols-2">
              <UploadCard
                inputName="modelImage"
                title="模特图"
                hint="上传清晰、无遮挡的模特全身或半身图"
                images={modelImage ? [modelImage] : []}
                onFilesSelected={(files) => handleSingleUpload("model", files)}
                onRemove={(id) => removeImage("model", id)}
                error={errors.model}
                required
              />
              <UploadCard
                inputName="productImage"
                title="产品平铺图"
                hint="建议使用白底、正面、完整展示的产品图"
                images={productImage ? [productImage] : []}
                onFilesSelected={(files) => handleSingleUpload("product", files)}
                onRemove={(id) => removeImage("product", id)}
                error={errors.product}
                required
              />
            </div>

            <UploadCard
              inputName="detailImages"
              title="产品细节图"
              hint="只上传衣服局部细节、纹理、领口、袖口、背面、五金等。不要上传其他模特或人脸，否则可能影响生成效果。"
              images={detailImages}
              onFilesSelected={handleDetailUpload}
              onRemove={(id) => removeImage("details", id)}
              error={errors.details}
              maxFiles={4}
              compact
            />

            <PromptModeSelector
              mode={promptMode}
              userPrompt={userPrompt}
              onModeChange={setPromptMode}
              onUserPromptChange={setUserPrompt}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 px-5 py-4">
              <div>
                <p className="text-xs font-medium text-indigo-500">当前可用余额</p>
                <p className="mt-1 text-2xl font-semibold text-indigo-950">{availableCredits} 积分</p>
              </div>
              {runningReservedCredits > 0 && (
                <p className="text-xs text-indigo-600">运行中任务已预留 {runningReservedCredits} 积分</p>
              )}
            </div>

            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
              <div>
                <label htmlFor="generation-model" className="text-xs font-medium text-slate-500">
                  生成模型
                </label>
                <select
                  id="generation-model"
                  value={selectedModelTier}
                  onChange={(event) => setSelectedModelTier(event.target.value as ModelTierId)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                >
                  {PUBLIC_MODEL_TIERS.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.label}，{tier.creditsPerImage} 积分 / 张
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {selectedTier.description}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">图片比例</p>
                <div className="mt-2 rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">3:4</div>
              </div>
              <div className="border-t border-slate-100 pt-4 sm:col-span-2">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-medium text-slate-700">生成数量</p>
                  <p className="text-xs text-amber-600">生成多张会消耗更多额度。</p>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="生成数量">
                  {([1, 2, 3, 4] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={generationCount === count}
                      onClick={() => setGenerationCount(count)}
                      className={`h-10 rounded-lg border text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:cursor-not-allowed ${
                        generationCount === count
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50"
                      }`}
                    >
                      {count} 张
                    </button>
                  ))}
                </div>
                <div className="mt-4 rounded-xl bg-indigo-50 px-3.5 py-3 text-sm text-indigo-700 sm:col-span-2">
                  预计消耗：{selectedTier.creditsPerImage} × {generationCount} 张 = <strong>{estimatedCredits} 积分</strong>
                </div>
              </div>
            </div>
          </section>

          <aside className="xl:sticky xl:top-24 xl:self-start" aria-label="生成结果">
            <ResultPanel
              results={results}
              runningJobCount={runningJobCount}
              error={generationError}
              notice={generationNotice}
              canGenerate={canGenerate}
              disabledReason={!hasRequiredImages ? "请先完成必填项" : !hasEnoughCredits ? "积分不足" : undefined}
              onGenerate={() => void handleGenerate()}
              onRemove={(id) => setResults((current) => current.filter((result) => result.id !== id))}
              onClear={() => {
                setResults([]);
                setGenerationNotice(undefined);
                setGenerationError(undefined);
              }}
            />
          </aside>
        </div>
      </div>
    </div>
  );
}
