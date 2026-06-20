import { getAIProvider, getAIServiceStatus } from "@/lib/ai/provider";
import {
  buildKnowledgeGraph,
  getMemoryReinforcementNodes,
  getRelatedKnowledgeNodes,
  searchKnowledgeGraph,
  type KnowledgeNode
} from "@/lib/knowledge/graph-builder";
import { buildLearningPath, type LearningPath } from "@/lib/learning/path";
import { buildUserLearningProfile, type UserLearningProfile } from "@/lib/learning/profile";
import type { MedicalReasoningResult } from "@/lib/medical/medical-reasoning-engine";
import { buildFinalMedicalDecision, type FinalMedicalDecision } from "@/lib/os/decision-engine";
import { runMedicalOSKernel, type MedicalOSContext } from "@/lib/os/medical-os-kernel";
import { switchMedicalMode } from "@/lib/os/mode-switcher";
import type { EnhancedSemanticContext } from "@/lib/semantic/semantic-engine";
import { assessEvidence, type EvidenceAssessment } from "@/lib/trust/evidence-engine";
import { assessTrustFromEvidence, type TrustAssessment } from "@/lib/trust/confidence-engine";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import type { AIMessage, KnowledgePoint, Question, ReviewTask, UserQuestionRecord } from "@/types";
import { serializeUserProfileContext } from "@/lib/user-profile/context";
import type { UserProfileData } from "@/lib/user-profile/types";

export interface RAGKnowledgeEvidence {
  id: string;
  title: string;
  subject: string;
  summary: string;
  tags: string[];
  masteryLevel: KnowledgePoint["masteryLevel"];
  importance: KnowledgePoint["importance"];
  nextReviewAt: string;
  relationIds: string[];
  retrievalScore: number;
}

export interface RAGMistakeEvidence {
  questionId: string;
  subject?: string;
  chapter?: string;
  mistakeReason?: string;
  aiAnalysis?: string;
  lastAnsweredAt: string;
}

export interface RAGReviewSignal {
  knowledgePointId: string;
  title: string;
  subject: string;
  stage: number;
  status: ReviewTask["status"];
  scheduledAt: string;
  masteryLevel: ReviewTask["masteryLevel"];
}

export interface RAGContext {
  question: string;
  userId: string;
  userProfile: UserProfileData;
  medicalOS: MedicalOSContext;
  enhancedSemanticContext: EnhancedSemanticContext;
  medicalReasoning: MedicalReasoningResult;
  evidenceAssessment: EvidenceAssessment | null;
  trustAssessment: TrustAssessment | null;
  finalMedicalDecision: FinalMedicalDecision | null;
  profile: UserLearningProfile;
  learningPath: LearningPath;
  knowledgeGraph: KnowledgeNode[];
  retrievedKnowledge: RAGKnowledgeEvidence[];
  relatedKnowledge: RAGKnowledgeEvidence[];
  memoryReinforcement: RAGKnowledgeEvidence[];
  reviewSignals: RAGReviewSignal[];
  mistakeHistory: RAGMistakeEvidence[];
  reasoningRules: string[];
}

export interface RAGAnswer {
  answer: string;
  context: RAGContext;
  usedDeepSeek: boolean;
}

function unique<T>(items: T[]) {
  return Array.from(new Set(items));
}

function compactText(value: string, maxLength = 220) {
  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function questionToText(question: string | Question) {
  return typeof question === "string" ? question : `${question.subject} ${question.chapter} ${question.stem} ${question.analysis}`;
}

function extractQueryTerms(question: string) {
  const normalized = question.toLowerCase();
  const latinTerms = normalized
    .split(/[^\p{L}\p{N}]+/u)
    .map((term) => term.trim())
    .filter((term) => term.length >= 2);
  const compact = normalized.replace(/[^\p{L}\p{N}]+/gu, "");
  const grams: string[] = [];

  for (const size of [2, 3, 4]) {
    for (let index = 0; index <= compact.length - size; index += 1) {
      grams.push(compact.slice(index, index + size));
    }
  }

  return unique([...latinTerms, ...grams]).slice(0, 80);
}

function mapQuestionsById(questions: Question[]) {
  return new Map(questions.map((question) => [question.id, question]));
}

function mapKnowledgeById(knowledgePoints: KnowledgePoint[]) {
  return new Map(knowledgePoints.map((knowledgePoint) => [knowledgePoint.id, knowledgePoint]));
}

function toKnowledgeEvidence(
  node: KnowledgeNode,
  knowledgePoint: KnowledgePoint | undefined,
  retrievalScore: number
): RAGKnowledgeEvidence {
  return {
    id: node.id,
    title: node.title,
    subject: node.subject,
    summary: compactText(knowledgePoint?.summary ?? ""),
    tags: knowledgePoint?.tags ?? [],
    masteryLevel: knowledgePoint?.masteryLevel ?? "unknown",
    importance: knowledgePoint?.importance ?? 3,
    nextReviewAt: knowledgePoint?.nextReviewAt ?? "",
    relationIds: node.relatedNodes,
    retrievalScore
  };
}

function retrieveKnowledge(question: string, knowledgePoints: KnowledgePoint[], graph: KnowledgeNode[]) {
  const knowledgeById = mapKnowledgeById(knowledgePoints);
  const queryTerms = extractQueryTerms(question);
  const graphHits = searchKnowledgeGraph(question, graph, 8).map((hit) =>
    toKnowledgeEvidence(hit.node, knowledgeById.get(hit.node.id), hit.score)
  );
  const directHits = knowledgePoints
    .map((knowledgePoint) => {
      const haystack = `${knowledgePoint.title} ${knowledgePoint.subject} ${knowledgePoint.tags.join(" ")} ${knowledgePoint.summary}`;
      const score = queryTerms.filter((token) => haystack.toLowerCase().includes(token)).length;

      return {
        knowledgePoint,
        score
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) =>
      toKnowledgeEvidence(
        graph.find((node) => node.id === item.knowledgePoint.id) ?? {
          id: item.knowledgePoint.id,
          title: item.knowledgePoint.title,
          subject: item.knowledgePoint.subject,
          relatedNodes: [],
          masteryLevel: 0
        },
        item.knowledgePoint,
        item.score
      )
    );

  const merged = [...graphHits, ...directHits];
  const seen = new Set<string>();

  return merged.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function getRelatedKnowledge(evidence: RAGKnowledgeEvidence[], knowledgePoints: KnowledgePoint[], graph: KnowledgeNode[]) {
  const knowledgeById = mapKnowledgeById(knowledgePoints);
  const related = evidence.flatMap((item) =>
    getRelatedKnowledgeNodes(graph, item.id).map((node) => toKnowledgeEvidence(node, knowledgeById.get(node.id), 0))
  );
  const seen = new Set(evidence.map((item) => item.id));

  return related.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function buildReviewSignals(reviewTasks: ReviewTask[], evidence: RAGKnowledgeEvidence[]): RAGReviewSignal[] {
  const evidenceIds = new Set(evidence.map((item) => item.id));

  return reviewTasks
    .filter((task) => evidenceIds.has(task.knowledgePointId) || task.status === "overdue" || task.status === "due")
    .sort((a, b) => {
      const statusWeight = (status: ReviewTask["status"]) => (status === "overdue" ? 0 : status === "due" ? 1 : status === "upcoming" ? 2 : 3);
      return statusWeight(a.status) - statusWeight(b.status) || new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
    })
    .slice(0, 10)
    .map((task) => ({
      knowledgePointId: task.knowledgePointId,
      title: task.title,
      subject: task.subject,
      stage: task.stage,
      status: task.status,
      scheduledAt: task.scheduledAt,
      masteryLevel: task.masteryLevel
    }));
}

function buildMistakeHistory(records: UserQuestionRecord[], questions: Question[], evidence: RAGKnowledgeEvidence[]): RAGMistakeEvidence[] {
  const evidenceIds = new Set(evidence.map((item) => item.id));
  const questionById = mapQuestionsById(questions);

  return records
    .filter((record) => !record.isCorrect)
    .map((record) => ({
      record,
      question: questionById.get(record.questionId)
    }))
    .filter((item) => {
      if (!item.question) return true;
      return item.question.relatedKnowledgePointIds.some((id) => evidenceIds.has(id));
    })
    .slice(0, 8)
    .map(({ record, question }) => ({
      questionId: record.questionId,
      subject: question?.subject,
      chapter: question?.chapter,
      mistakeReason: record.mistakeReason,
      aiAnalysis: record.aiAnalysis,
      lastAnsweredAt: record.lastAnsweredAt
    }));
}

function buildReasoningRules() {
  return [
    "回答必须优先引用 retrievedKnowledge、relatedKnowledge、reviewSignals、mistakeHistory 中的事实。",
    "如果知识库没有覆盖问题，应明确说明当前用户知识库证据不足，再给出学习方向。",
    "解释医学机制时按：概念定义 -> 机制链条 -> 易错点 -> 复习动作。",
    "必须结合用户遗忘风险、掌握水平、错题原因给出个性化复习建议。",
    "不得伪造指南、真题来源、临床诊断结论或数据库中不存在的学习记录。"
  ];
}

export async function buildContext(
  question: string | Question,
  userId: string,
  suppliedUserProfile?: UserProfileData
): Promise<RAGContext> {
  const questionText = questionToText(question);
  const userProfile = suppliedUserProfile ?? (await userProfileRepository.getOrCreateForUser(userId));
  const modeSwitch = switchMedicalMode(questionText);
  const medicalOS = runMedicalOSKernel({
    userId,
    userInput: questionText,
    modeSwitch
  });
  const enhancedSemanticContext = medicalOS.semanticContext;
  const medicalReasoning = medicalOS.medicalReasoning;
  const [knowledgePoints, reviewTasks, questionRecords, questions] = await Promise.all([
    knowledgeRepository.listByUser(userId),
    reviewRepository.listByUser(userId),
    questionRepository.listRecordsByUser(userId),
    questionRepository.listQuestions()
  ]);
  const profile = buildUserLearningProfile({
    knowledgePoints,
    questionRecords,
    reviewTasks,
    questions
  });
  const learningPath = buildLearningPath(profile, userProfile);
  const knowledgeGraph = buildKnowledgeGraph(knowledgePoints);
  const retrievedKnowledge = retrieveKnowledge(questionText, knowledgePoints, knowledgeGraph);
  const relatedKnowledge = getRelatedKnowledge(retrievedKnowledge, knowledgePoints, knowledgeGraph).slice(0, 8);
  const memoryReinforcement = getMemoryReinforcementNodes(knowledgeGraph, 8).map((node) =>
    toKnowledgeEvidence(node, mapKnowledgeById(knowledgePoints).get(node.id), 0)
  );
  const evidenceForSignals = [...retrievedKnowledge, ...relatedKnowledge, ...memoryReinforcement];

  const context: RAGContext = {
    question: questionText,
    userId,
    userProfile,
    medicalOS,
    enhancedSemanticContext,
    medicalReasoning,
    evidenceAssessment: null,
    trustAssessment: null,
    finalMedicalDecision: null,
    profile,
    learningPath,
    knowledgeGraph,
    retrievedKnowledge,
    relatedKnowledge,
    memoryReinforcement,
    reviewSignals: buildReviewSignals(reviewTasks, evidenceForSignals),
    mistakeHistory: buildMistakeHistory(questionRecords, questions, evidenceForSignals),
    reasoningRules: buildReasoningRules()
  };

  const evidenceAssessment = assessEvidence(context);
  const trustAssessment = assessTrustFromEvidence(medicalReasoning.conclusion, evidenceAssessment, context);
  const finalMedicalDecision = buildFinalMedicalDecision({
    osContext: medicalOS,
    reasoning: medicalReasoning,
    evidenceAssessment,
    trustAssessment
  });

  return {
    ...context,
    evidenceAssessment,
    trustAssessment,
    finalMedicalDecision
  };
}

export function buildRAGMessages(context: RAGContext): AIMessage[] {
  return [
    {
      role: "system",
      content: [
        "你是 MedForge AI 的医学AI操作系统。必须先服从 Medical OS Kernel 的模式调度，再基于 RAG 上下文回答。",
        context.medicalOS.behaviorPrompt,
        serializeUserProfileContext(context.userProfile),
        "不能脱离用户知识结构、遗忘风险、知识图谱、学习历史、错题记录、医学推理链、证据可信度和最终医学决策。"
      ].join("\n")
    },
    {
      role: "user",
      content: [
        `用户问题：${context.question}`,
        `用户资料：${JSON.stringify(context.userProfile)}`,
        `Medical OS Kernel：${JSON.stringify({
          mode: context.medicalOS.mode,
          modeSwitch: context.medicalOS.modeSwitch,
          behaviorPrompt: context.medicalOS.behaviorPrompt,
          emergency: context.medicalOS.emergency,
          patientSimulation: context.medicalOS.patientSimulation,
          hospitalWorkflow: context.medicalOS.hospitalWorkflow,
          subsystemState: context.medicalOS.subsystemState,
          orchestrationTrace: context.medicalOS.orchestrationTrace
        })}`,
        `推理规则：${context.reasoningRules.join("；")}`,
        `医学语义增强上下文：${JSON.stringify({
          domain: context.enhancedSemanticContext.domain,
          domainConfidence: context.enhancedSemanticContext.domainConfidence,
          normalizedTerms: context.enhancedSemanticContext.normalizedTerms,
          medicalEntities: context.enhancedSemanticContext.medicalEntities,
          umlsMappedConcepts: context.enhancedSemanticContext.umlsMappedConcepts.map((concept) => ({
            sourceTerm: concept.sourceTerm,
            normalizedTerm: concept.normalizedTerm,
            canonicalName: concept.canonicalName,
            semanticType: concept.semanticType,
            confidence: concept.confidence
          })),
          ragHints: context.enhancedSemanticContext.ragHints
        })}`,
        `医学推理链：${JSON.stringify({
          reasoningSteps: context.medicalReasoning.reasoningSteps.map((step) => step.name),
          systems: context.medicalReasoning.systems,
          facts: context.medicalReasoning.facts.slice(0, 8),
          entities: context.medicalReasoning.entities.slice(0, 12),
          causalChains: context.medicalReasoning.causalChains.slice(0, 6).map((chain) => ({
            chain: chain.labels.join(" -> "),
            mechanisms: chain.mechanisms,
            system: chain.system,
            confidence: chain.confidence
          })),
          conclusion: context.medicalReasoning.conclusion,
          validation: context.medicalReasoning.validation
        })}`,
        `证据与可信度：${JSON.stringify({
          evidenceAssessment: context.evidenceAssessment,
          trustAssessment: context.trustAssessment
        })}`,
        `医学决策整合：${JSON.stringify(context.finalMedicalDecision)}`,
        `学习画像：${JSON.stringify(context.profile)}`,
        `学习路径：${JSON.stringify(context.learningPath)}`,
        `检索到的知识点：${JSON.stringify(context.retrievedKnowledge)}`,
        `知识图谱关联：${JSON.stringify(context.relatedKnowledge)}`,
        `记忆强化候选：${JSON.stringify(context.memoryReinforcement)}`,
        `复习信号：${JSON.stringify(context.reviewSignals)}`,
        `错题记录：${JSON.stringify(context.mistakeHistory)}`,
        "请输出：1. 当前模式与优先级；2. 直接回答；3. 医学推理过程（事实 -> 实体 -> 系统 -> 因果链 -> 结论）；4. RAG证据与可信度说明；5. 根据模式给出下一步动作。"
      ].join("\n\n")
    }
  ];
}

function buildContextGroundedUnavailableAnswer(context: RAGContext) {
  const evidenceTitles = unique(context.retrievedKnowledge.map((item) => item.title)).slice(0, 4);
  const riskTitles = unique(context.memoryReinforcement.map((item) => item.title)).slice(0, 4);

  return [
    "DeepSeek API Key 未连接，当前只返回基于本地知识上下文的学习提示。",
    evidenceTitles.length ? `相关知识点：${evidenceTitles.join("、")}。` : "当前知识库没有检索到强相关知识点。",
    context.profile.weakestSubjects.length ? `薄弱学科：${context.profile.weakestSubjects.join("、")}。` : "",
    riskTitles.length ? `优先强化：${riskTitles.join("、")}。` : "",
    context.learningPath.todayTasks.length ? `今日动作：${context.learningPath.todayTasks.slice(0, 3).join("；")}。` : ""
  ]
    .filter(Boolean)
    .join("\n");
}

export async function answerWithRAG(
  question: string | Question,
  userId: string,
  userProfile?: UserProfileData
): Promise<RAGAnswer> {
  const context = await buildContext(question, userId, userProfile);
  const status = getAIServiceStatus();

  if (!status.hasApiKey || status.status !== "connected") {
    return {
      answer: buildContextGroundedUnavailableAnswer(context),
      context,
      usedDeepSeek: false
    };
  }

  const answer = await getAIProvider().chat(buildRAGMessages(context));

  return {
    answer,
    context,
    usedDeepSeek: true
  };
}
