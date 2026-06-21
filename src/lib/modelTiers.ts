import "server-only";

import type { ModelTierId } from "@/lib/publicModelTiers";

const MODEL_TIERS = {
  "suda-tryon-2k": {
    id: "suda-tryon-2k",
    label: "Suda 换装 2K",
    providerModel: "nano-banana-2",
    creditsPerImage: 4,
  },
  "suda-tryon-4k": {
    id: "suda-tryon-4k",
    label: "Suda 换装 4K",
    providerModel: "nano-banana-2-4k",
    creditsPerImage: 5,
  },
} as const satisfies Record<ModelTierId, {
  id: ModelTierId;
  label: string;
  providerModel: string;
  creditsPerImage: number;
}>;

export function getModelTier(modelTier: string) {
  if (modelTier in MODEL_TIERS) {
    return MODEL_TIERS[modelTier as ModelTierId];
  }
  return null;
}

export function calculateGenerationCredits(input: {
  modelTier: string;
  count: number;
}) {
  const tier = getModelTier(input.modelTier);
  if (!tier) throw new Error("Unsupported model tier");
  return tier.creditsPerImage * Math.max(0, Math.trunc(input.count));
}
