export const PUBLIC_MODEL_TIERS = [
  {
    id: "suda-tryon-2k",
    label: "Suda 换装 2K",
    description: "适合快速生成和日常使用",
    creditsPerImage: 4,
  },
  {
    id: "suda-tryon-4k",
    label: "Suda 换装 4K",
    description: "高清输出，适合正式商品图",
    creditsPerImage: 5,
  },
] as const;

export type ModelTierId = (typeof PUBLIC_MODEL_TIERS)[number]["id"];

export const DEFAULT_MODEL_TIER: ModelTierId = "suda-tryon-4k";

export function isModelTierId(value: string): value is ModelTierId {
  return PUBLIC_MODEL_TIERS.some((tier) => tier.id === value);
}
