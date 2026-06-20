import { aiOrchestrator } from "@/core/engine/ai-orchestrator";
import { getAIServiceStatus } from "@/lib/ai/provider";
import { buildKnowledgeGraph, getMemoryReinforcementNodes, type KnowledgeNode } from "@/lib/knowledge/graph-builder";
import { buildLearningPath, type LearningPath } from "@/lib/learning/path";
import { getUserLearningProfile, type UserLearningProfile } from "@/lib/learning/profile";
import { buildUserProfileBehavior } from "@/lib/user-profile/context";
import type { UserProfileData } from "@/lib/user-profile/types";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import type { KnowledgePoint, Question, QuestionDifficulty, QuestionOption, QuestionType, ReviewTask } from "@/types";

export interface ExamQuestionGenerationOptions {
  count?: number;
  difficulty?: QuestionDifficulty | "adaptive";
  questionType?: QuestionType | "mixed";
  focus?: "weak-points" | "memory-risk" | "knowledge-graph" | "simulation";
  useAI?: boolean;
}

export interface ExamFocusPoint {
  knowledgePoint: KnowledgePoint;
  graphNode?: KnowledgeNode;
  reason: string;
  priority: number;
}

export interface ExamGenerationContext {
  userId: string;
  profile: UserLearningProfile;
  userProfile: UserProfileData;
  learningPath: LearningPath;
  knowledgeGraph: KnowledgeNode[];
  focusPoints: ExamFocusPoint[];
  dueReviewTasks: ReviewTask[];
}

type QuestionDraft = Partial<Omit<Question, "id" | "sourceProvider">> & {
  options?: QuestionOption[];
};

const defaultQuestionCount = 5;
const maxQuestionCount = 20;

function clampCount(count?: number) {
  return Math.max(1, Math.min(maxQuestionCount, Math.round(count ?? defaultQuestionCount)));
}

function parseJsonFromText(text: string): unknown {
  const trimmed = text.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
    if (fenced) {
      try {
        return JSON.parse(fenced);
      } catch {
        // Continue to bracket extraction.
      }
    }

    const objectStart = trimmed.indexOf("{");
    const objectEnd = trimmed.lastIndexOf("}");
    const arrayStart = trimmed.indexOf("[");
    const arrayEnd = trimmed.lastIndexOf("]");
    const objectCandidate = objectStart >= 0 && objectEnd > objectStart ? trimmed.slice(objectStart, objectEnd + 1) : "";
    const arrayCandidate = arrayStart >= 0 && arrayEnd > arrayStart ? trimmed.slice(arrayStart, arrayEnd + 1) : "";
    const candidate = arrayCandidate && (!objectCandidate || arrayStart < objectStart) ? arrayCandidate : objectCandidate;

    if (!candidate) return null;

    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeDifficulty(value: unknown, fallback: QuestionDifficulty): QuestionDifficulty {
  return value === "easy" || value === "medium" || value === "hard" ? value : fallback;
}

function normalizeQuestionType(value: unknown, fallback: QuestionType): QuestionType {
  return value === "multiple" || value === "single" ? value : fallback;
}

function normalizeOptions(options: unknown): QuestionOption[] {
  if (!Array.isArray(options)) return [];

  return options
    .filter((option): option is Record<string, unknown> => isRecord(option))
    .map((option, index) => ({
      id: typeof option.id === "string" && option.id.trim() ? option.id.trim() : String.fromCharCode(65 + index),
      label: typeof option.label === "string" && option.label.trim() ? option.label.trim() : String.fromCharCode(65 + index),
      content: typeof option.content === "string" ? option.content.trim() : ""
    }))
    .filter((option) => option.content);
}

function extractQuestionDrafts(raw: unknown): QuestionDraft[] {
  if (Array.isArray(raw)) return raw.filter(isRecord) as QuestionDraft[];
  if (isRecord(raw) && Array.isArray(raw.questions)) return raw.questions.filter(isRecord) as QuestionDraft[];
  return [];
}

function difficultyForPoint(
  point: KnowledgePoint,
  options: ExamQuestionGenerationOptions,
  userProfile: UserProfileData
): QuestionDifficulty {
  if (options.difficulty && options.difficulty !== "adaptive") return options.difficulty;
  const baseDifficulty =
    point.masteryLevel === "unknown" || point.importance >= 5
      ? "hard"
      : point.masteryLevel === "fuzzy" || point.importance >= 4
        ? "medium"
        : "easy";
  const preferredDifficulty = buildUserProfileBehavior(userProfile).preferredExamDifficulty;

  if (preferredDifficulty === "easy" && baseDifficulty === "hard") return "medium";
  if (preferredDifficulty === "hard" && baseDifficulty === "easy") return "medium";
  return baseDifficulty;
}

function typeForIndex(index: number, options: ExamQuestionGenerationOptions): QuestionType {
  if (options.questionType && options.questionType !== "mixed") return options.questionType;
  return index % 3 === 2 ? "multiple" : "single";
}

function mapById<T extends { id: string }>(items: T[]) {
  return new Map(items.map((item) => [item.id, item]));
}

function scoreFocusPoint(point: KnowledgePoint, profile: UserLearningProfile, dueReviewTasks: ReviewTask[]) {
  const riskTitleScore = profile.riskKnowledgePoints.includes(point.title) ? 6 : 0;
  const weakSubjectScore = profile.weakestSubjects.includes(point.subject) ? 4 : 0;
  const masteryScore = point.masteryLevel === "unknown" ? 5 : point.masteryLevel === "fuzzy" ? 3 : 0;
  const dueReviewScore = dueReviewTasks.some((task) => task.knowledgePointId === point.id) ? 4 : 0;
  const importanceScore = point.importance;

  return riskTitleScore + weakSubjectScore + masteryScore + dueReviewScore + importanceScore;
}

function buildFocusReason(point: KnowledgePoint, profile: UserLearningProfile, dueReviewTasks: ReviewTask[]) {
  const reasons = [];

  if (profile.riskKnowledgePoints.includes(point.title)) reasons.push("学习画像标记为高风险知识点");
  if (profile.weakestSubjects.includes(point.subject)) reasons.push(`属于薄弱学科 ${point.subject}`);
  if (point.masteryLevel !== "mastered") reasons.push(`掌握状态为 ${point.masteryLevel}`);
  if (dueReviewTasks.some((task) => task.knowledgePointId === point.id)) reasons.push("存在到期或逾期复习任务");
  if (!reasons.length) reasons.push("知识图谱中可用于保持考试手感");

  return reasons.join("；");
}

function selectFocusPoints(
  knowledgePoints: KnowledgePoint[],
  graph: KnowledgeNode[],
  profile: UserLearningProfile,
  dueReviewTasks: ReviewTask[],
  count: number,
  focus: ExamQuestionGenerationOptions["focus"]
): ExamFocusPoint[] {
  const nodeById = mapById(graph);
  const memoryNodeIds = new Set(getMemoryReinforcementNodes(graph, count).map((node) => node.id));
  const pool = knowledgePoints
    .map((point) => {
      const basePriority = scoreFocusPoint(point, profile, dueReviewTasks);
      const focusBoost =
        focus === "memory-risk" && memoryNodeIds.has(point.id)
          ? 5
          : focus === "knowledge-graph"
            ? (nodeById.get(point.id)?.relatedNodes.length ?? 0)
            : focus === "simulation"
              ? point.importance
              : 0;

      return {
        knowledgePoint: point,
        graphNode: nodeById.get(point.id),
        reason: buildFocusReason(point, profile, dueReviewTasks),
        priority: basePriority + focusBoost
      };
    })
    .sort((a, b) => b.priority - a.priority || b.knowledgePoint.importance - a.knowledgePoint.importance);

  return pool.slice(0, Math.max(count, 1));
}

function makeFallbackOptions(point: KnowledgePoint): QuestionOption[] {
  return [
    { id: "A", label: "A", content: `能围绕「${point.title}」说出定义、机制和常见题眼。` },
    { id: "B", label: "B", content: "只需要记住一个孤立关键词，不需要理解机制。"},
    { id: "C", label: "C", content: "只依据个人经验判断，不回到教材和资料来源。" },
    { id: "D", label: "D", content: "跳过复习任务，等做题错误后再处理。" }
  ];
}

function buildDeterministicQuestion(
  focusPoint: ExamFocusPoint,
  index: number,
  options: ExamQuestionGenerationOptions,
  userProfile: UserProfileData
): Question {
  const point = focusPoint.knowledgePoint;
  const questionType = typeForIndex(index, options);
  const difficulty = difficultyForPoint(point, options, userProfile);
  const correctOptionIds = questionType === "multiple" ? ["A", "B"] : ["A"];
  const questionOptions =
    questionType === "multiple"
      ? [
          { id: "A", label: "A", content: `复述「${point.title}」的核心概念。` },
          { id: "B", label: "B", content: "说明它与相关机制、错题或复习任务的联系。" },
          { id: "C", label: "C", content: "完全忽略知识图谱中的关联节点。" },
          { id: "D", label: "D", content: "只记住结论，不检查易错条件。" }
        ]
      : makeFallbackOptions(point);

  return {
    id: `exam_${Date.now()}_${index}`,
    subject: point.subject,
    chapter: point.tags[0] ?? point.subject,
    difficulty,
    type: questionType,
    stem:
      questionType === "multiple"
        ? `关于「${point.title}」的考试复习，下列哪些做法最能降低失分风险？`
        : `围绕「${point.title}」备考时，以下哪一项最符合医学考试复习要求？`,
    options: questionOptions,
    correctOptionIds,
    analysis: `${focusPoint.reason}。解析：${point.summary || "应回到资料来源，按概念、机制、题眼、易错点四步复盘。"}`,
    sourceProvider: "MedForgeExamGenerator",
    relatedKnowledgePointIds: [
      point.id,
      ...(focusPoint.graphNode?.relatedNodes ?? []).slice(0, 3)
    ]
  };
}

function normalizeGeneratedQuestion(
  draft: QuestionDraft,
  focusPoint: ExamFocusPoint,
  index: number,
  options: ExamQuestionGenerationOptions,
  sourceProvider: string,
  userProfile: UserProfileData
): Question {
  const point = focusPoint.knowledgePoint;
  const fallback = buildDeterministicQuestion(focusPoint, index, options, userProfile);
  const questionOptions = normalizeOptions(draft.options);
  const correctOptionIds = Array.isArray(draft.correctOptionIds)
    ? draft.correctOptionIds.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : fallback.correctOptionIds;

  return {
    id: `exam_${Date.now()}_${index}`,
    subject: typeof draft.subject === "string" && draft.subject.trim() ? draft.subject.trim() : point.subject,
    chapter: typeof draft.chapter === "string" && draft.chapter.trim() ? draft.chapter.trim() : point.tags[0] ?? point.subject,
    difficulty: normalizeDifficulty(draft.difficulty, fallback.difficulty),
    type: normalizeQuestionType(draft.type, fallback.type),
    stem: typeof draft.stem === "string" && draft.stem.trim() ? draft.stem.trim() : fallback.stem,
    options: questionOptions.length >= 4 ? questionOptions.slice(0, 6) : fallback.options,
    correctOptionIds: correctOptionIds.length ? correctOptionIds : fallback.correctOptionIds,
    analysis: typeof draft.analysis === "string" && draft.analysis.trim() ? draft.analysis.trim() : fallback.analysis,
    sourceProvider,
    relatedKnowledgePointIds: Array.isArray(draft.relatedKnowledgePointIds) && draft.relatedKnowledgePointIds.length
      ? draft.relatedKnowledgePointIds.filter((item): item is string => typeof item === "string")
      : fallback.relatedKnowledgePointIds
  };
}

async function generateWithAI(context: ExamGenerationContext, options: ExamQuestionGenerationOptions): Promise<Question[]> {
  const count = context.focusPoints.length;
  const messages = [
    {
      role: "system",
      content:
        "你是 MedForge AI 的医学考试出题助手。只能基于用户知识点、学习画像和知识图谱生成原创训练题；禁止声称是真题、押题命中或来自第三方题库。"
    },
    {
      role: "user",
      content: [
        `请生成 ${count} 道医学考试训练题。只返回 JSON，不要使用 Markdown。`,
        "JSON 格式：{\"questions\":[{\"subject\":\"...\",\"chapter\":\"...\",\"difficulty\":\"easy|medium|hard\",\"type\":\"single|multiple\",\"stem\":\"...\",\"options\":[{\"id\":\"A\",\"label\":\"A\",\"content\":\"...\"}],\"correctOptionIds\":[\"A\"],\"analysis\":\"...\",\"relatedKnowledgePointIds\":[\"...\"]}]}",
        `出题选项：${JSON.stringify(options)}`,
        `用户资料：${JSON.stringify(context.userProfile)}`,
        `学习画像：${JSON.stringify(context.profile)}`,
        `学习路径：${JSON.stringify(context.learningPath)}`,
        `重点考点：${JSON.stringify(context.focusPoints.map((item) => ({
          id: item.knowledgePoint.id,
          title: item.knowledgePoint.title,
          subject: item.knowledgePoint.subject,
          tags: item.knowledgePoint.tags,
          summary: item.knowledgePoint.summary,
          masteryLevel: item.knowledgePoint.masteryLevel,
          importance: item.knowledgePoint.importance,
          relatedNodes: item.graphNode?.relatedNodes ?? [],
          reason: item.reason
        })))}`
      ].join("\n\n")
    }
  ] as const;
  const response = await aiOrchestrator.run({
    task: "raw-chat",
    userId: context.userId,
    input: {
      kind: "question",
      messages: [...messages]
    },
    messages: [...messages],
    userProfile: context.userProfile
  });
  const drafts = extractQuestionDrafts(parseJsonFromText(response.response));

  return context.focusPoints.map((focusPoint, index) =>
    normalizeGeneratedQuestion(drafts[index] ?? {}, focusPoint, index, options, "DeepSeekExamGenerator", context.userProfile)
  );
}

export async function buildExamGenerationContext(
  userId: string,
  options: ExamQuestionGenerationOptions = {}
): Promise<ExamGenerationContext> {
  const count = clampCount(options.count);
  const [knowledgePoints, profile, reviewTasks, userProfile] = await Promise.all([
    knowledgeRepository.listByUser(userId),
    getUserLearningProfile(userId),
    reviewRepository.listByUser(userId),
    userProfileRepository.getOrCreateForUser(userId)
  ]);
  const learningPath = buildLearningPath(profile, userProfile);
  const knowledgeGraph = buildKnowledgeGraph(knowledgePoints);
  const dueReviewTasks = reviewTasks.filter((task) => task.status === "due" || task.status === "overdue");
  const focusPoints = selectFocusPoints(
    knowledgePoints,
    knowledgeGraph,
    profile,
    dueReviewTasks,
    count,
    options.focus ?? "weak-points"
  );

  return {
    userId,
    profile,
    userProfile,
    learningPath,
    knowledgeGraph,
    focusPoints,
    dueReviewTasks
  };
}

export async function generateExamQuestions(
  userId: string,
  options: ExamQuestionGenerationOptions = {}
): Promise<Question[]> {
  const context = await buildExamGenerationContext(userId, options);

  if (!context.focusPoints.length) return [];

  if (options.useAI !== false && getAIServiceStatus().hasApiKey) {
    try {
      return await generateWithAI(context, options);
    } catch (error) {
      console.error("[MedForge AI] exam question generation failed:", error);
    }
  }

  return context.focusPoints.map((focusPoint, index) =>
    buildDeterministicQuestion(focusPoint, index, options, context.userProfile)
  );
}
