import type { RAGContext } from "@/lib/rag/orchestrator";
import { assessEvidence, type EvidenceAssessment } from "@/lib/trust/evidence-engine";
import { assessTrustFromEvidence, type TrustAssessment } from "@/lib/trust/confidence-engine";
import type { MedicalReasoningGraph } from "@/core/reasoning/medical-reasoning-core";
import type { StructuredMedicalContext } from "@/core/intelligence/medical-intelligence-engine";

export interface TrustResult {
  confidence: number;
  safetyLevel: string;
  evidenceStrength: number;
  warnings: string[];
  evidenceAssessment?: EvidenceAssessment;
  trustAssessment?: TrustAssessment;
}

function heuristicTrust(context: StructuredMedicalContext, reasoning: MedicalReasoningGraph): TrustResult {
  const entityScore = Math.min(0.3, context.medicalEntities.length * 0.04);
  const conceptScore = Math.min(0.25, context.umlsMappedConcepts.length * 0.035);
  const reasoningScore = Math.min(0.3, reasoning.activeCausalChains.length * 0.05);
  const validationScore = reasoning.reasoning.validation.score * 0.15;
  const confidence = Number(Math.min(0.95, entityScore + conceptScore + reasoningScore + validationScore).toFixed(3));

  return {
    confidence,
    safetyLevel: confidence >= 0.7 ? "learning_safe" : confidence >= 0.45 ? "needs_caution" : "insufficient_evidence",
    evidenceStrength: Number((entityScore + conceptScore + reasoningScore).toFixed(3)),
    warnings: reasoning.reasoning.validation.warnings
  };
}

export function evaluateTrust(input: {
  answer: string;
  ragContext?: RAGContext;
  structuredContext: StructuredMedicalContext;
  reasoningGraph: MedicalReasoningGraph;
}): TrustResult {
  if (input.ragContext) {
    const evidenceAssessment = input.ragContext.evidenceAssessment ?? assessEvidence(input.ragContext);
    const trustAssessment = input.ragContext.trustAssessment ?? assessTrustFromEvidence(input.answer, evidenceAssessment, input.ragContext);

    return {
      confidence: trustAssessment.confidence.finalScore,
      safetyLevel: trustAssessment.safety.level,
      evidenceStrength: evidenceAssessment.confidenceScore / 100,
      warnings: [...trustAssessment.safety.riskWarnings, ...trustAssessment.limitations],
      evidenceAssessment,
      trustAssessment
    };
  }

  return heuristicTrust(input.structuredContext, input.reasoningGraph);
}
