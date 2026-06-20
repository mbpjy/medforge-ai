import { buildMedicalCausalGraph, type MedicalCausalGraph } from "@/lib/medical/causal-graph";
import { buildMedicalReasoning, type MedicalReasoningResult } from "@/lib/medical/medical-reasoning-engine";
import type { StructuredMedicalContext } from "@/core/intelligence/medical-intelligence-engine";
import type { UnifiedMedicalInput } from "@/core/input/unified-input";

export interface MedicalReasoningGraph {
  inputId: string;
  reasoning: MedicalReasoningResult;
  causalGraph: MedicalCausalGraph;
  activeCausalChains: MedicalReasoningResult["causalChains"];
  clinicalHypotheses: string[];
  diagnosisSignals: string[];
  conclusion: string;
}

function hypothesesFromContext(context: StructuredMedicalContext) {
  const diseaseTerms = context.umlsMappedConcepts
    .filter((concept) => concept.semanticType === "disease")
    .map((concept) => concept.normalizedTerm);
  return Array.from(new Set(diseaseTerms)).slice(0, 6);
}

function diagnosisSignalsFromReasoning(reasoning: MedicalReasoningResult) {
  return [
    ...reasoning.systems.map((system) => `system:${system}`),
    ...reasoning.entities.map((entity) => `entity:${entity.type}:${entity.text}`),
    ...reasoning.causalChains.slice(0, 4).map((chain) => `chain:${chain.labels.join("->")}`)
  ].slice(0, 16);
}

export function buildMedicalReasoningGraph(input: UnifiedMedicalInput, context: StructuredMedicalContext): MedicalReasoningGraph {
  const reasoning = buildMedicalReasoning(input.content);

  return {
    inputId: input.id,
    reasoning,
    causalGraph: buildMedicalCausalGraph(),
    activeCausalChains: reasoning.causalChains,
    clinicalHypotheses: hypothesesFromContext(context),
    diagnosisSignals: diagnosisSignalsFromReasoning(reasoning),
    conclusion: reasoning.conclusion
  };
}
