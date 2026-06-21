import { NextResponse } from "next/server";
import {
  buildFinalPrompt,
  ecommercePreset,
  type PromptMode,
} from "@/lib/serverPromptPresets";
import {
  generateTryOnImage,
  NanoBananaClientError,
} from "@/lib/nanoBananaClient";
import {
  calculateGenerationCredits,
  getModelTier,
} from "@/lib/modelTiers";
import { DEFAULT_MODEL_TIER } from "@/lib/publicModelTiers";
import { createClient as createSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  ensureGenerationBucket,
  GenerationStorageError,
  removeStoredImages,
  storeGeneratedImage,
} from "@/lib/generationStorage";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_DETAIL_IMAGES = 4;
const MAX_TOTAL_UPLOAD_BYTES = 45 * 1024 * 1024;
const DEFAULT_STYLE = "电商白底";

function isMockGenerationEnabled() {
  return process.env.USE_MOCK_GENERATION?.trim().toLowerCase() === "true";
}

function getMaxUploadMb() {
  const configuredValue = Number(process.env.MAX_UPLOAD_MB ?? 10);
  return Number.isFinite(configuredValue) && configuredValue > 0 ? configuredValue : 10;
}

type ErrorResponse = {
  success: false;
  error: string;
  errors?: string[];
};

class GenerateRouteError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "GenerateRouteError";
    this.status = status;
  }
}

function safeErrorMessage(error: unknown) {
  return error instanceof Error ? error.message.replace(/[\r\n]+/g, " ").slice(0, 300) : "unknown error";
}

function errorResponse(error: string, status = 400, errors?: string[]) {
  return NextResponse.json<ErrorResponse>(
    { success: false, error, ...(errors?.length ? { errors } : {}) },
    { status },
  );
}

function isFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File;
}

function readString(formData: FormData, key: string, fallback = "") {
  const value = formData.get(key);
  return typeof value === "string" ? value : fallback;
}

function validateImage(file: File, label: string, maxUploadMb: number) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `${label}格式不支持，只允许 JPG、PNG 或 WebP。`;
  }
  if (file.size > maxUploadMb * 1024 * 1024) {
    return `${label}超过 ${maxUploadMb}MB，请压缩后重新上传。`;
  }
  return null;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("[generate] step failed", {
      step: "admin_client_config",
      hasPublicConfig: isSupabaseConfigured(),
      hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    });
    return errorResponse("图片保存失败", 503);
  }

  const supabase = await createSupabaseClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return errorResponse("请先登录", 401);

  let reservationId: string | null = null;
  let admin: ReturnType<typeof createAdminClient> | null = null;
  let uploadedPaths: string[] = [];
  let currentStep = "request_validation";

  try {
    currentStep = "form_data_parse";
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch (error) {
      console.error("[generate] step failed", {
        step: currentStep,
        message: safeErrorMessage(error),
      });
      return errorResponse("上传文件过大或格式异常，请压缩图片后重试。", 413);
    }
    currentStep = "request_validation";
    const modelImage = formData.get("modelImage");
    const productImage = formData.get("productImage");
    const detailEntries = formData.getAll("detailImages");

    if (!isFile(modelImage) || modelImage.size === 0) {
      return errorResponse("请上传模特图。");
    }
    if (!isFile(productImage) || productImage.size === 0) {
      return errorResponse("请上传产品平铺图。");
    }
    if (detailEntries.length > MAX_DETAIL_IMAGES) {
      return errorResponse("产品细节图最多上传 4 张。");
    }
    if (detailEntries.some((entry) => !isFile(entry))) {
      return errorResponse("产品细节图数据无效，请重新上传。");
    }

    const detailImages = detailEntries as File[];
    const maxUploadMb = getMaxUploadMb();
    const filesToValidate: Array<{ file: File; label: string }> = [
      { file: modelImage, label: "模特图" },
      { file: productImage, label: "产品平铺图" },
      ...detailImages.map((file, index) => ({ file, label: `产品细节图 ${index + 1}` })),
    ];

    const totalUploadBytes = filesToValidate.reduce(
      (total, item) => total + item.file.size,
      0,
    );
    if (totalUploadBytes > MAX_TOTAL_UPLOAD_BYTES) {
      return errorResponse("上传图片总大小不能超过 45MB", 413);
    }

    for (const { file, label } of filesToValidate) {
      const validationError = validateImage(file, label, maxUploadMb);
      if (validationError) return errorResponse(validationError);
    }

    const promptModeValue = readString(formData, "promptMode", "preset");
    if (promptModeValue !== "preset" && promptModeValue !== "custom") {
      return errorResponse("生成模式无效。");
    }

    const promptMode: PromptMode = promptModeValue;
    const userPrompt = promptMode === "custom" ? readString(formData, "userPrompt").trim() : "";
    const configuredDefaultTier = process.env.DEFAULT_MODEL_TIER?.trim();
    const defaultModelTier = configuredDefaultTier && getModelTier(configuredDefaultTier)
      ? configuredDefaultTier
      : DEFAULT_MODEL_TIER;
    const modelTierId = readString(
      formData,
      "modelTier",
      defaultModelTier,
    ).trim() || defaultModelTier;
    const modelTier = getModelTier(modelTierId);
    if (!modelTier) return errorResponse("不支持的模型档位");
    const aspectRatio = readString(formData, "aspectRatio", "3:4");
    const style = readString(formData, "style", DEFAULT_STYLE).trim() || DEFAULT_STYLE;
    const countValue = readString(formData, "count", "1");
    if (!/^[1-4]$/.test(countValue)) {
      return errorResponse("生成数量必须是 1、2、3 或 4。");
    }
    const count = Number(countValue);
    const reservedCredits = calculateGenerationCredits({
      modelTier: modelTier.id,
      count,
    });

    currentStep = "admin_client_create";
    const adminClient = createAdminClient();
    admin = adminClient;
    currentStep = "storage_bucket_check";
    await ensureGenerationBucket(adminClient);
    currentStep = "credit_reservation";
    reservationId = crypto.randomUUID();
    const { error: reserveError } = await adminClient.rpc(
      "reserve_generation_credits",
      {
        p_reservation_id: reservationId,
        p_user_id: user.id,
        p_amount: reservedCredits,
        p_reason: `${modelTier.label} × ${count}`,
      },
    );

    if (reserveError) {
      if (reserveError.message.includes("INSUFFICIENT_CREDITS")) {
        return errorResponse("积分不足", 402);
      }
      console.error("[generate] step failed", {
        step: currentStep,
        code: reserveError.code,
        message: reserveError.message.slice(0, 300),
      });
      return errorResponse("积分预留失败，请稍后重试", 500);
    }

    // finalPrompt 仅在服务端构建和消费，绝不进入 API 响应。
    const finalPrompt = buildFinalPrompt({ promptMode, userPrompt });
    let generationResult: { imageUrls: string[]; errors: string[] };
    currentStep = "pearapi_generation";
    if (isMockGenerationEnabled()) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      generationResult = {
        imageUrls: Array.from({ length: count }, () => "/mock-try-on-result.svg"),
        errors: [],
      };
    } else {
      generationResult = await generateTryOnImage({
        modelImage,
        productImage,
        detailImages,
        finalPrompt,
        providerModel: modelTier.providerModel,
        aspectRatio,
        style,
        count,
      });
    }
    console.info("[generate] step complete", {
      step: currentStep,
      imageCount: generationResult.imageUrls.length,
      errorCount: generationResult.errors.length,
    });
    if (!generationResult.imageUrls.length) {
      throw new GenerateRouteError("第三方生成失败", 502);
    }

    const createdAt = new Date().toISOString();
    currentStep = "storage_image_processing";
    const storageTasks = generationResult.imageUrls.map((imageUrl) =>
      storeGeneratedImage({
        admin: adminClient,
        userId: user.id,
        generationId: crypto.randomUUID(),
        imageUrl,
      }),
    );
    const storageSettled = await Promise.allSettled(storageTasks);
    const storedImages = storageSettled.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    uploadedPaths = storedImages.flatMap((image) => [image.originalPath, image.thumbnailPath]);
    const storageErrors = storageSettled.flatMap((result, index) => {
      if (result.status === "fulfilled") return [];
      console.error("[generate] item failed", {
        step: currentStep,
        imageNumber: index + 1,
        message: result.reason instanceof Error ? result.reason.message : "unknown",
      });
      return [`第 ${index + 1} 张图片保存失败`];
    });
    const generationErrors = [...generationResult.errors, ...storageErrors];
    const costCredits = calculateGenerationCredits({
      modelTier: modelTier.id,
      count: storedImages.length,
    });
    const generationRows = storedImages.map((image) => ({
      id: image.generationId,
      image_url: image.originalImageUrl,
      original_image_url: image.originalImageUrl,
      thumbnail_image_url: image.thumbnailImageUrl,
      model_tier: modelTier.id,
      model_label: modelTier.label,
      aspect_ratio: aspectRatio,
      prompt_mode: promptMode,
      preset_label: promptMode === "preset" ? ecommercePreset.label : null,
      user_prompt: userPrompt || null,
      cost_credits: modelTier.creditsPerImage,
      created_at: createdAt,
    }));

    currentStep = "database_history_and_credit_settlement";
    const { data: creditsBalance, error: settlementError } = await adminClient.rpc(
      "finalize_generation_credits",
      {
        p_reservation_id: reservationId,
        p_user_id: user.id,
        p_cost_amount: costCredits,
        p_generations: generationRows,
      },
    );

    if (settlementError) {
      console.error("[generate] step failed", {
        step: currentStep,
        code: settlementError.code,
        message: settlementError.message.slice(0, 300),
      });
      const creditFailure = /RESERVATION|PROFILE|SETTLEMENT|CREDIT/i.test(settlementError.message);
      throw new GenerateRouteError(
        creditFailure ? "积分结算失败" : "历史记录保存失败",
        500,
      );
    }

    console.log(`已保存 ${generationRows.length} 条历史记录`);

    reservationId = null;

    if (!storedImages.length) {
      return errorResponse("图片保存失败", 502, generationErrors);
    }

    return NextResponse.json({
      success: true,
      partial: generationErrors.length > 0,
      images: storedImages.map((image) => ({
        id: image.generationId,
        imageUrl: `/api/history/${image.generationId}/image?variant=original`,
        createdAt,
      })),
      modelTier: modelTier.id,
      modelLabel: modelTier.label,
      creditsPerImage: modelTier.creditsPerImage,
      costCredits,
      creditsBalance,
      aspectRatio,
      style,
      promptMode,
      presetLabel: ecommercePreset.label,
      userPrompt,
      errors: generationErrors,
    });
  } catch (error) {
    if (admin && uploadedPaths.length) {
      await removeStoredImages(admin, uploadedPaths);
    }
    if (reservationId && admin) {
      const { error: refundError } = await admin.rpc(
        "finalize_generation_credits",
        {
          p_reservation_id: reservationId,
          p_user_id: user.id,
          p_cost_amount: 0,
          p_generations: [],
        },
      );
      if (refundError) {
        console.error("[generate] step failed", {
          step: "credit_refund_after_failure",
          code: refundError.code,
          message: refundError.message.slice(0, 300),
        });
      }
    }
    if (error instanceof NanoBananaClientError) {
      console.error("[generate] step failed", {
        step: "pearapi_generation",
        message: safeErrorMessage(error),
      });
      return errorResponse("第三方生成失败", error.status);
    }
    if (error instanceof GenerationStorageError) {
      return errorResponse("图片保存失败", 502);
    }
    if (error instanceof GenerateRouteError) {
      return errorResponse(error.message, error.status);
    }
    console.error("[generate] unexpected failure", {
      step: currentStep,
      message: safeErrorMessage(error),
    });
    if (currentStep === "admin_client_create" || currentStep.startsWith("storage_")) {
      return errorResponse("图片保存失败", 502);
    }
    return errorResponse("生成请求处理失败，请稍后重试", 500);
  }
}
