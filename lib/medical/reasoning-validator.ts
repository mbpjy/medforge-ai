import type { MedicalCausalChain } from "@/lib/medical/causal-graph";
import type { StructuredMedicalUnderstanding } from "@/lib/medical/structured-medical-parser";

export interface MedicalReasoningValidation {
  isValid: boolean;
  score: number;
  warnings: string[];
  safeguards: string[];
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function validateMedicalReasoning(input: {
  understanding: StructuredMedicalUnderstanding;
  causalChains: MedicalCausalChain[];
  conclusion: string;
}): MedicalReasoningValidation {
  const warnings: string[] = [];
  const safeguards = [
    "该推理用于医学学习与考试复习，不替代临床诊断。",
    "若涉及真实症状、用药或治疗决策，应由医生结合病史、查体和检查结果判断。"
  ];

  if (!input.understanding.facts.length) warnings.push("未抽取到明确医学事实，推理依据较弱。");
  if (!input.understanding.entities.length) warnings.push("未识别到医学实体，需谨慎解释。");
  if (!input.causalChains.length) warnings.push("未匹配到稳定医学因果链，只能给出概念层面结论。");
  if (input.understanding.systems.includes("general")) warnings.push("系统分类不明确。");
  if (input.conclusion.length < 12) warnings.push("结论过短，可能缺少机制解释。");

  const factScore = Math.min(0.25, input.understanding.facts.length * 0.04);
  const entityScore = Math.min(0.25, input.understanding.entities.length * 0.05);
  const chainScore = Math.min(0.3, input.causalChains.length * 0.08);
  const systemScore = input.understanding.systems.includes("general") ? 0.05 : 0.15;
  const conclusionScore = input.conclusion.length >= 20 ? 0.05 : 0;
  const score = Number(clamp01(factScore + entityScore + chainScore + systemScore + conclusionScore).toFixed(2));

  return {
    isValid: score >= 0.55 && warnings.length <= 2,
    score,
    warnings,
    safeguards
  };
}
