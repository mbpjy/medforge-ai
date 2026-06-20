import { findCausalChains, formatCausalChain, type MedicalCausalChain, type MedicalSystem } from "@/lib/medical/causal-graph";
import { validateMedicalReasoning, type MedicalReasoningValidation } from "@/lib/medical/reasoning-validator";
import { parseStructuredMedicalText, type ExtractedMedicalFact, type StructuredMedicalUnderstanding } from "@/lib/medical/structured-medical-parser";
import type { MedicalEntity } from "@/lib/medical/medical-ner";

export interface MedicalReasoningStep {
  name: "fact extraction" | "entity recognition" | "system classification" | "causal reasoning" | "conclusion generation";
  output: unknown;
}

export interface MedicalReasoningResult {
  input: string;
  structuredUnderstanding: StructuredMedicalUnderstanding;
  facts: ExtractedMedicalFact[];
  entities: MedicalEntity[];
  systems: MedicalSystem[];
  causalChains: MedicalCausalChain[];
  conclusion: string;
  reasoningSteps: MedicalReasoningStep[];
  validation: MedicalReasoningValidation;
}

function chainSummary(chains: MedicalCausalChain[]) {
  return chains.slice(0, 3).map((chain) => formatCausalChain(chain));
}

function generateConclusion(input: {
  understanding: StructuredMedicalUnderstanding;
  causalChains: MedicalCausalChain[];
}) {
  const systems = input.understanding.systems.filter((system) => system !== "general");
  const terms = input.understanding.normalizedTerms.slice(0, 5);
  const chains = chainSummary(input.causalChains);

  if (chains.length) {
    return [
      systems.length ? `主要涉及 ${systems.join("、")} 系统。` : "主要系统尚不明确。",
      terms.length ? `核心概念为 ${terms.join("、")}。` : "",
      `可形成医学因果链：${chains.join("；")}。`,
      "回答时应按事实依据、实体关系、因果机制和学习结论展开。"
    ]
      .filter(Boolean)
      .join("");
  }

  return [
    systems.length ? `主要涉及 ${systems.join("、")} 系统。` : "主要系统尚不明确。",
    terms.length ? `识别到核心概念 ${terms.join("、")}。` : "未识别到足够核心概念。",
    "当前缺少明确因果链，应优先补充病理生理机制后再生成结论。"
  ].join("");
}

export function buildMedicalReasoning(text: string): MedicalReasoningResult {
  const structuredUnderstanding = parseStructuredMedicalText(text);
  const causalInput = [
    structuredUnderstanding.semanticContext.normalizedText,
    ...structuredUnderstanding.normalizedTerms,
    ...structuredUnderstanding.entities.map((entity) => entity.text)
  ].join("\n");
  const causalChains = findCausalChains(causalInput);
  const conclusion = generateConclusion({ understanding: structuredUnderstanding, causalChains });
  const validation = validateMedicalReasoning({ understanding: structuredUnderstanding, causalChains, conclusion });

  const reasoningSteps: MedicalReasoningStep[] = [
    {
      name: "fact extraction",
      output: structuredUnderstanding.facts
    },
    {
      name: "entity recognition",
      output: structuredUnderstanding.entities
    },
    {
      name: "system classification",
      output: structuredUnderstanding.systems
    },
    {
      name: "causal reasoning",
      output: causalChains
    },
    {
      name: "conclusion generation",
      output: conclusion
    }
  ];

  return {
    input: text,
    structuredUnderstanding,
    facts: structuredUnderstanding.facts,
    entities: structuredUnderstanding.entities,
    systems: structuredUnderstanding.systems,
    causalChains,
    conclusion,
    reasoningSteps,
    validation
  };
}

export class MedicalReasoningEngine {
  reason(text: string) {
    return buildMedicalReasoning(text);
  }
}

export const medicalReasoningEngine = new MedicalReasoningEngine();
