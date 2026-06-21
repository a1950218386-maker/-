import "server-only";

export type GenerateTryOnInput = {
  finalPrompt: string;
  providerModel: string;
  aspectRatio: string;
  style: string;
  modelImage: File;
  productImage: File;
  detailImages: File[];
  count: number;
};

type PearApiResponse = {
  data?: Array<{
    b64_json?: unknown;
    url?: unknown;
  }>;
  error?: unknown;
  message?: unknown;
};

type ImageEncoding = "base64" | "data-url";

export class NanoBananaClientError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "NanoBananaClientError";
    this.status = status;
  }
}

async function fileToBase64(file: File) {
  const arrayBuffer = await file.arrayBuffer();
  return Buffer.from(arrayBuffer).toString("base64");
}

function getImageEncoding(): ImageEncoding {
  return process.env.NANO_BANANA_IMAGE_FORMAT?.trim().toLowerCase() === "data-url"
    ? "data-url"
    : "base64";
}

function sanitizeErrorSummary(summary: string, apiKey: string, finalPrompt: string) {
  return summary
    .replaceAll(apiKey, "[REDACTED]")
    .replaceAll(finalPrompt, "[REDACTED_PROMPT]")
    .replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, "Bearer [REDACTED]")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 300);
}

function isHtmlResponse(response: Response, responseText: string) {
  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  return contentType.includes("text/html") || /^\s*(<!doctype html|<html)/i.test(responseText);
}

function getErrorSummary(
  payload: PearApiResponse | null,
  responseText: string,
  apiKey: string,
  finalPrompt: string,
) {
  const candidate = payload?.error ?? payload?.message;
  if (typeof candidate === "string") {
    return sanitizeErrorSummary(candidate, apiKey, finalPrompt);
  }
  if (
    candidate &&
    typeof candidate === "object" &&
    "message" in candidate &&
    typeof candidate.message === "string"
  ) {
    return sanitizeErrorSummary(candidate.message, apiKey, finalPrompt);
  }
  if (responseText) return sanitizeErrorSummary(responseText, apiKey, finalPrompt);
  return "未返回错误详情";
}

function getPublicErrorMessage(status: number, htmlResponse: boolean, summary: string) {
  if (
    /(?:model.*(?:not found|does not exist|unsupported|invalid|unavailable))|(?:(?:not found|does not exist|unsupported|invalid|unavailable).*model)|(?:模型.*(?:不存在|不支持|不可用|无效))/i.test(
      summary,
    )
  ) {
    return "该模型暂不可用，请更换模型后重试。";
  }
  if (htmlResponse) return "第三方生成服务暂时异常，请稍后重试";
  if (status === 401 || status === 403) return "第三方生成服务鉴权失败";
  if (status === 429) return "第三方生成服务请求过于频繁，请稍后重试";
  return "第三方生成服务暂时异常，请稍后重试";
}

function extractFirstImageUrl(payload: PearApiResponse | null) {
  if (!Array.isArray(payload?.data)) return null;

  for (const item of payload.data) {
    if (typeof item.b64_json === "string" && item.b64_json) {
      return `data:image/png;base64,${item.b64_json}`;
    }
    if (typeof item.url === "string" && item.url) {
      return item.url;
    }
  }
  return null;
}

async function generateOneTryOnImage(input: {
  endpoint: string;
  apiKey: string;
  providerModel: string;
  finalPrompt: string;
  images: string[];
  aspectRatio: string;
}) {
  const body = {
    model: input.providerModel,
    prompt: input.finalPrompt,
    images: input.images,
    response_format: "b64_json",
    task_type: "sync",
    aspect_ratio: input.aspectRatio,
    n: 1,
  };

  let response: Response;
  try {
    response = await fetch(input.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error("PearAPI request failed", {
      error: error instanceof Error ? error.message : "Network error",
    });
    throw new NanoBananaClientError("第三方生成服务暂时异常，请稍后重试");
  }

  const responseText = await response.text();
  const htmlResponse = isHtmlResponse(response, responseText);
  let json: PearApiResponse | null = null;
  if (responseText && !htmlResponse) {
    try {
      json = JSON.parse(responseText) as PearApiResponse;
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const summary = htmlResponse
      ? `HTML error response (${responseText.length} characters)`
      : getErrorSummary(json, responseText, input.apiKey, input.finalPrompt);
    console.error("PearAPI single-image generation failed", {
      status: response.status,
      error: summary,
    });
    throw new NanoBananaClientError(
      getPublicErrorMessage(response.status, htmlResponse, summary),
    );
  }

  const imageUrl = extractFirstImageUrl(json);
  if (!imageUrl) {
    console.error("PearAPI response did not contain image data", {
      status: response.status,
    });
    throw new NanoBananaClientError("第三方生成服务暂时异常，请稍后重试");
  }

  return imageUrl;
}

export async function generateTryOnImage(
  input: GenerateTryOnInput,
): Promise<{ imageUrls: string[]; errors: string[] }> {
  const apiKey = process.env.NANO_BANANA_API_KEY?.trim();
  const baseUrl = (
    process.env.NANO_BANANA_API_BASE_URL?.trim() || "https://api.pearapi.ai"
  ).replace(/\/+$/, "");

  if (!apiKey) {
    throw new NanoBananaClientError("真实生成服务尚未配置 API Key。", 503);
  }

  const sourceFiles = [input.modelImage, input.productImage, ...input.detailImages];
  const base64Images = await Promise.all(sourceFiles.map(fileToBase64));
  const imageEncoding = getImageEncoding();
  const images = base64Images.map((base64, index) =>
    imageEncoding === "data-url"
      ? `data:${sourceFiles[index].type};base64,${base64}`
      : base64,
  );
  const requestInput = {
    endpoint: `${baseUrl}/v1/images/edits`,
    apiKey,
    providerModel: input.providerModel,
    finalPrompt: input.finalPrompt,
    images,
    aspectRatio: input.aspectRatio || "3:4",
  };

  const count = Math.min(4, Math.max(1, Math.trunc(input.count)));
  const tasks = Array.from({ length: count }, () =>
    generateOneTryOnImage(requestInput),
  );
  const settled = await Promise.allSettled(tasks);
  const imageUrls: string[] = [];
  const errors: string[] = [];

  settled.forEach((result, index) => {
    if (result.status === "fulfilled") {
      imageUrls.push(result.value);
      return;
    }

    const message = result.reason instanceof NanoBananaClientError
      ? result.reason.message
      : "第三方生成服务暂时异常，请稍后重试";
    console.error("PearAPI concurrent item failed", {
      item: index + 1,
      error: message,
    });
    errors.push(`第 ${index + 1} 张生成失败：${message}`);
  });

  return { imageUrls, errors };
}
