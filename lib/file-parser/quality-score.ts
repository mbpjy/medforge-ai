import type { MedicalDocument } from "@/lib/file-parser/v3-understanding";
import type { StructuredPPT } from "@/lib/file-parser/ppt-structure-enhancer";

export interface FileQualityScore {
  textCompleteness: number;
  structureQuality: number;
  ocrConfidence: number;
  overallScore: number;
  needsEnhancement: boolean;
}

export interface FileQualityInput {
  text: string;
  type: string;
  warning?: string;
  structured?: MedicalDocument;
  pptStructure?: StructuredPPT;
  ocrConfidence?: number;
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, Number(value.toFixed(3))));
}

function warningIncludes(warning: string | undefined, keyword: string) {
  return Boolean(warning?.includes(keyword));
}

function scoreTextCompleteness(input: FileQualityInput) {
  const length = input.text.trim().length;
  let score = length >= 1500 ? 1 : length >= 600 ? 0.82 : length >= 180 ? 0.62 : length >= 60 ? 0.42 : 0.18;

  if (input.type === "PDF" && (warningIncludes(input.warning, "pdf_parse_fallback") || length < 80)) score -= 0.38;
  if (input.type === "PPTX" && warningIncludes(input.warning, "ppt_partial_safe_mode")) score -= 0.28;
  if (warningIncludes(input.warning, "safe_text_fallback")) score -= 0.3;

  return clamp01(score);
}

function scoreStructure(input: FileQualityInput) {
  const sectionCount = input.structured?.sections.length ?? 0;
  const conceptCount = input.structured?.concepts.length ?? 0;
  const relationCount = input.structured?.relations.length ?? 0;
  let score = 0.25 + Math.min(0.3, sectionCount * 0.06) + Math.min(0.25, conceptCount * 0.025) + Math.min(0.2, relationCount * 0.02);

  if (input.type === "PPTX") {
    const slideCount = input.pptStructure?.slides.length ?? 0;
    const bulletCount = input.pptStructure?.slides.reduce((sum, slide) => sum + slide.bullets.length, 0) ?? 0;
    score = Math.max(score, 0.2 + Math.min(0.35, slideCount * 0.08) + Math.min(0.3, bulletCount * 0.025));
    if (slideCount === 0 || bulletCount === 0) score -= 0.25;
  }

  if (warningIncludes(input.warning, "unsupported_v1_safe_mode")) score -= 0.18;
  if (warningIncludes(input.warning, "safe_text_fallback")) score -= 0.22;

  return clamp01(score);
}

function scoreOCR(input: FileQualityInput) {
  if (input.type !== "图片 OCR") return 1;
  if (typeof input.ocrConfidence !== "number") return warningIncludes(input.warning, "ocr_empty_safe_mode") ? 0.1 : 0.45;
  if (warningIncludes(input.warning, "ocr_low_confidence")) return Math.min(input.ocrConfidence, 0.45);
  return clamp01(input.ocrConfidence);
}

export function calculateQuality(input: FileQualityInput): FileQualityScore {
  const textCompleteness = scoreTextCompleteness(input);
  const structureQuality = scoreStructure(input);
  const ocrConfidence = scoreOCR(input);
  const ocrWeight = input.type === "图片 OCR" ? 0.25 : 0.08;
  const overallScore = clamp01(textCompleteness * 0.46 + structureQuality * (0.54 - ocrWeight) + ocrConfidence * ocrWeight);

  return {
    textCompleteness,
    structureQuality,
    ocrConfidence,
    overallScore,
    needsEnhancement: overallScore < 0.6
  };
}
