import type { RAGAnswer, RAGContext, RAGKnowledgeEvidence } from "@/lib/rag/orchestrator";
import type { ReviewTask } from "@/types";

export interface Evidence {
  knowledgePointIds: string[];
  reviewTaskIds: string[];
  graphNodeIds: string[];
  memoryReferences: string[];
}

export interface EvidenceBuildOptions {
  reviewTasks?: ReviewTask[];
  maxMemoryReferences?: number;
}

export interface EvidenceAssessment {
  evidence: Evidence;
  confidenceScore: number;
  explanation: string;
  limitations: string[];
}

function unique(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function evidenceIds(items: RAGKnowledgeEvidence[]) {
  return items.map((item) => item.id);
}

function buildReviewTaskIds(context: RAGContext, reviewTasks: ReviewTask[] = []) {
  if (!reviewTasks.length) return [];

  const signalKeys = new Set(
    context.reviewSignals.map((signal) =>
      [
        signal.knowledgePointId,
        signal.title,
        signal.stage,
        signal.scheduledAt,
        signal.status
      ].join("|")
    )
  );

  return reviewTasks
    .filter((task) =>
      signalKeys.has(
        [
          task.knowledgePointId,
          task.title,
          task.stage,
          task.scheduledAt,
          task.status
        ].join("|")
      )
    )
    .map((task) => task.id);
}

function buildMemoryReferences(context: RAGContext, maxMemoryReferences: number) {
  return context.memoryReinforcement
    .slice(0, maxMemoryReferences)
    .map((item) => {
      const reason = item.masteryLevel === "mastered" ? "保持巩固" : item.masteryLevel === "fuzzy" ? "模糊待强化" : "未知或遗忘风险";
      return `${item.title}｜${item.subject}｜${reason}`;
    });
}

export function buildEvidence(context: RAGContext, options: EvidenceBuildOptions = {}): Evidence {
  const knowledgePointIds = unique([
    ...evidenceIds(context.retrievedKnowledge),
    ...evidenceIds(context.relatedKnowledge)
  ]);
  const graphNodeIds = unique([
    ...context.retrievedKnowledge.flatMap((item) => [item.id, ...item.relationIds]),
    ...context.relatedKnowledge.flatMap((item) => [item.id, ...item.relationIds])
  ]);
  const reviewTaskIds = unique(buildReviewTaskIds(context, options.reviewTasks));
  const memoryReferences = unique(buildMemoryReferences(context, options.maxMemoryReferences ?? 5));

  return {
    knowledgePointIds,
    reviewTaskIds,
    graphNodeIds,
    memoryReferences
  };
}

export function scoreEvidence(context: RAGContext, evidence: Evidence) {
  const retrievalScore = evidence.knowledgePointIds.length ? 35 : 0;
  const graphScore = evidence.graphNodeIds.length ? Math.min(25, evidence.graphNodeIds.length * 4) : 0;
  const reviewScore = context.reviewSignals.length ? 20 : 0;
  const memoryScore = evidence.memoryReferences.length ? Math.min(15, evidence.memoryReferences.length * 3) : 0;
  const mistakeScore = context.mistakeHistory.length ? 5 : 0;

  return clampScore(retrievalScore + graphScore + reviewScore + memoryScore + mistakeScore);
}

export function explainEvidenceScore(context: RAGContext, evidence: Evidence, confidenceScore: number) {
  const parts = [
    evidence.knowledgePointIds.length
      ? `命中 ${evidence.knowledgePointIds.length} 个用户知识点`
      : "未命中用户知识点",
    evidence.graphNodeIds.length
      ? `关联 ${evidence.graphNodeIds.length} 个知识图谱节点`
      : "暂无知识图谱关联",
    context.reviewSignals.length
      ? `包含 ${context.reviewSignals.length} 条复习/遗忘信号`
      : "暂无复习信号",
    context.mistakeHistory.length
      ? `参考 ${context.mistakeHistory.length} 条错题历史`
      : "暂无相关错题历史",
    `可信度评分 ${confidenceScore}/100`
  ];

  return parts.join("；");
}

export function findEvidenceLimitations(context: RAGContext, evidence: Evidence) {
  const limitations: string[] = [];

  if (!evidence.knowledgePointIds.length) {
    limitations.push("当前回答缺少用户知识库中的直接知识点证据。");
  }

  if (!context.mistakeHistory.length) {
    limitations.push("当前问题没有匹配到相关错题记录，错因解释可能不够个性化。");
  }

  if (!context.reviewSignals.length) {
    limitations.push("当前问题没有匹配到明确复习任务信号，遗忘风险判断依赖学习画像与知识图谱。");
  }

  if (evidence.reviewTaskIds.length === 0 && context.reviewSignals.length > 0) {
    limitations.push("RAGContext 中存在复习信号，但未提供 ReviewTask 原始列表，因此无法追溯到具体 ReviewTask ID。");
  }

  return limitations;
}

export function assessEvidence(context: RAGContext, options: EvidenceBuildOptions = {}): EvidenceAssessment {
  const evidence = buildEvidence(context, options);
  const confidenceScore = scoreEvidence(context, evidence);

  return {
    evidence,
    confidenceScore,
    explanation: explainEvidenceScore(context, evidence, confidenceScore),
    limitations: findEvidenceLimitations(context, evidence)
  };
}

export function assessRAGAnswer(answer: RAGAnswer, options: EvidenceBuildOptions = {}): EvidenceAssessment {
  return assessEvidence(answer.context, options);
}
