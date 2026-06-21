import "server-only";

export type PromptMode = "preset" | "custom";

const referenceImageOrder = `
Reference image order:
Image_1_Model_Base is the first input image and must be used only as the model identity, pose, body shape, framing, and background reference.
Image_2_Main_Garment is the second input image and must be used as the target garment reference.
Image_3_Detail_1 to Image_6_Detail_4, if provided, are garment detail references only.
`;

export const hiddenBasePrompt = `
${referenceImageOrder}

Global requirements:
- Preserve Image_1_Model_Base identity, face, skin tone, hair, pose, body proportions, framing, lighting, focus, and background.
- Replace only the clothing area targeted by Image_2_Main_Garment.
- Never treat garment or detail references as additional people, faces, poses, or backgrounds.
- Produce one coherent, sharp, fully opaque photograph with natural contrast and accurate color.
- No haze, fog, ghosting, double exposure, transparency, duplicated body parts, blended faces, washed-out colors, or soft overlay.
`;

export const ecommercePreset = {
  id: "ecommerce-smart",
  label: "电商智能换装",
  prompt: `
Create a high-fidelity ecommerce virtual try-on result.

1. BASE MODEL RETENTION
Use Image_1_Model_Base only for the original model identity, pose, body shape, crop, lighting, and background. Keep all unaffected areas unchanged.

2. TARGET GARMENT APPLICATION
Dress the model in the exact garment from Image_2_Main_Garment. Preserve its silhouette, construction, fabric, color, pattern, length, and fit while applying realistic fabric physics to the model's pose.

3. OPTIONAL GARMENT DETAILS
Use Image_3_Detail_1, Image_4_Detail_2, Image_5_Detail_3, and Image_6_Detail_4 only when provided. They may refine garment texture, stitching, neckline, cuffs, back construction, lining, closures, buttons, zippers, and hardware. They must never alter the model's identity or introduce another person.

4. FINAL QUALITY
The result must look like a single clean professional photograph, not a composite. Keep edges crisp, facial details clear, lighting consistent, colors solid, and the garment naturally integrated without haze or ghosting.
  `,
};

export function buildFinalPrompt(input: {
  promptMode: PromptMode;
  userPrompt?: string;
}) {
  if (input.promptMode === "preset") {
    return `${hiddenBasePrompt}

${ecommercePreset.prompt}`;
  }

  const userPrompt = input.userPrompt ?? "";

  return `${hiddenBasePrompt}

${userPrompt}`;
}
