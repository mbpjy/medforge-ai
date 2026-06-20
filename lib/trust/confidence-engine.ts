import type { RAGAnswer, RAGContext } from "@/lib/rag/orchestrator";
import { assessEvidence, assessRAGAnswer, type Evidence, type EvidenceAssessment, type EvidenceBuildOptions } from "@/lib/trust/evidence-engine";

export interface ConfidenceScore {
  finalScore: number;
  breakdown: {
    knowledgeWeight: number;
    memoryWeight: number;
    graphWeight: number;
    reviewWeight: number;
  };
}

export type MedicalSafetyLevel = "learning_safe" | "needs_caution" | "clinical_risk" | "insufficient_evidence";

export interface MedicalSafetyAssessment {
  level: MedicalSafetyLevel;
  riskWarnings: string[];
  requiresProfessionalCare: boolean;
}

export interface TrustAssessment {
  confidence: ConfidenceScore;
  safety: MedicalSafetyAssessment;
  evidence: Evidence;
  explanation: string;
  limitations: string[];
}

const highRiskMedicalTerms = [
  "急诊",
  "胸痛",
  "呼吸困难",
  "意识丧失",
  "大出血",
  "过敏性休克",
  "自杀",
  "猝死",
  "停药",
  "换药",
  "剂量",
  "处方",
  "手术",
  "诊断为",
  "治疗方案"
];

const cautionMedicalTerms = [
  "诊断",
  "治疗",
  "用药",
  "药物",
  "禁忌",
  "副作用",
  "检查",
  "化验",
  "指南",
  "临床"
];

function roundScore(value: number) {
  return Math.max(0, Math.min(1, Number(value.toFixed(3))));
}

function containsAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function scoreKnowledge(evidence: Evidence) {
  return Math.min(0.4, evidence.knowledgePointIds.length * 0.08);
}

function scoreMemory(evidence: Evidence) {
  return Math.min(0.2, evidence.memoryReferences.length * 0.04);
}

function scoreGraph(evidence: Evidence) {
  return Math.min(0.25, evidence.graphNodeIds.length * 0.025);
}

function scoreReview(evidence: Evidence, context?: RAGContext) {
  if (evidence.reviewTaskIds.length) return Math.min(0.15, evidence.reviewTaskIds.length * 0.03);
  if (context?.reviewSignals.length) return Math.min(0.12, context.reviewSignals.length * 0.02);
  return 0;
}

function applyEvidenceQualityPenalty(score: number, assessment: EvidenceAssessment) {
  const missingDirectEvidence = assessment.evidence.knowledgePointIds.length === 0;
  const manyLimitations = assessment.limitations.length >= 2;
  let adjusted = score;

  if (missingDirectEvidence) adjusted -= 0.18;
  if (manyLimitations) adjusted -= 0.08;

  return Math.max(0, adjusted);
}

export function calculateConfidenceScore(assessment: EvidenceAssessment, context?: RAGContext): ConfidenceScore {
  const knowledgeWeight = scoreKnowledge(assessment.evidence);
  const memoryWeight = scoreMemory(assessment.evidence);
  const graphWeight = scoreGraph(assessment.evidence);
  const reviewWeight = scoreReview(assessment.evidence, context);
  const rawScore = knowledgeWeight + memoryWeight + graphWeight + reviewWeight;

  return {
    finalScore: roundScore(applyEvidenceQualityPenalty(rawScore, assessment)),
    breakdown: {
      knowledgeWeight: roundScore(knowledgeWeight),
      memoryWeight: roundScore(memoryWeight),
      graphWeight: roundScore(graphWeight),
      reviewWeight: roundScore(reviewWeight)
    }
  };
}

export function assessMedicalSafety(answer: string, confidence: ConfidenceScore, assessment: EvidenceAssessment): MedicalSafetyAssessment {
  const normalized = answer.toLowerCase();
  const hasHighRiskTerms = containsAny(normalized, highRiskMedicalTerms);
  const hasCautionTerms = containsAny(normalized, cautionMedicalTerms);
  const hasWeakEvidence = confidence.finalScore < 0.45 || assessment.evidence.knowledgePointIds.length === 0;
  const riskWarnings: string[] = [];

  if (hasHighRiskTerms) {
    riskWarnings.push("回答涉及诊疗、用药、急症或高风险医学决策，必须由执业医生结合线下情况判断。");
  }

  if (hasCautionTerms) {
    riskWarnings.push("回答包含临床医学术语，应作为学习解释，不应直接用于自我诊断或治疗。");
  }

  if (hasWeakEvidence) {
    riskWarnings.push("当前知识库证据不足，建议补充资料或回到教材、指南、课堂内容核对。");
  }

  if (assessment.limitations.length) {
    riskWarnings.push(...assessment.limitations.slice(0, 2));
  }

  if (hasHighRiskTerms) {
    return {
      level: "clinical_risk",
      riskWarnings,
      requiresProfessionalCare: true
    };
  }

  if (hasWeakEvidence) {
    return {
      level: "insufficient_evidence",
      riskWarnings,
      requiresProfessionalCare: false
    };
  }

  if (hasCautionTerms || confidence.finalScore < 0.7) {
    return {
      level: "needs_caution",
      riskWarnings,
      requiresProfessionalCare: false
    };
  }

  return {
    level: "learning_safe",
    riskWarnings,
    requiresProfessionalCare: false
  };
}

export function assessTrustFromEvidence(answer: string, evidenceAssessment: EvidenceAssessment, context?: RAGContext): TrustAssessment {
  const confidence = calculateConfidenceScore(evidenceAssessment, context);
  const safety = assessMedicalSafety(answer, confidence, evidenceAssessment);

  return {
    confidence,
    safety,
    evidence: evidenceAssessment.evidence,
    explanation: evidenceAssessment.explanation,
    limitations: evidenceAssessment.limitations
  };
}

export function assessTrustFromContext(answer: string, context: RAGContext, options: EvidenceBuildOptions = {}): TrustAssessment {
  const evidenceAssessment = assessEvidence(context, options);
  return assessTrustFromEvidence(answer, evidenceAssessment, context);
}

export function assessTrustedRAGAnswer(answer: RAGAnswer, options: EvidenceBuildOptions = {}): TrustAssessment {
  const evidenceAssessment = assessRAGAnswer(answer, options);
  return assessTrustFromEvidence(answer.answer, evidenceAssessment, answer.context);
}
