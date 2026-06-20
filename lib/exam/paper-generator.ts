import { loadQuestionBank } from "@/lib/question-bank/service";
import type { Question } from "@/lib/question-bank/types";

export type ExamPaperCategory = "basic" | "clinical" | "hard";

export interface ExamPaperConfig {
  userId: string;
  title?: string;
  totalQuestions?: number;
  durationMinutes?: number;
  maxScore?: number;
  subject?: string;
  tags?: string[];
  seed?: string;
}

export interface ExamPaperQuestion {
  id: string;
  sourceQuestionId: string;
  category: ExamPaperCategory;
  points: number;
  question: Question;
}

export interface ExamPaper {
  id: string;
  userId: string;
  title: string;
  durationMinutes: number;
  maxScore: number;
  questions: ExamPaperQuestion[];
  blueprint: {
    basicCount: number;
    clinicalCount: number;
    hardCount: number;
    ratio: {
      basic: 0.4;
      clinical: 0.4;
      hard: 0.2;
    };
  };
  generatedAt: string;
}

const clinicalTerms = ["临床", "内科", "外科", "妇产", "儿科", "诊断", "病例", "治疗", "急诊"];

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededSort(questions: Question[], seed: string) {
  return [...questions].sort((left, right) => stableHash(`${seed}:${left.id}`) - stableHash(`${seed}:${right.id}`));
}

function isClinicalQuestion(question: Question) {
  const text = `${question.subject} ${question.chapter} ${question.tags.join(" ")} ${question.stem}`;
  return clinicalTerms.some((term) => text.includes(term));
}

function selectQuestions(pool: Question[], fallback: Question[], count: number, seed: string) {
  const candidates = seededSort(pool.length ? pool : fallback, seed);
  if (!candidates.length) throw new Error("题库为空，无法生成试卷。");

  return Array.from({ length: count }, (_, index) => candidates[index % candidates.length]);
}

function allocateQuestionCounts(totalQuestions: number) {
  const basicCount = Math.floor(totalQuestions * 0.4);
  const clinicalCount = Math.floor(totalQuestions * 0.4);
  return {
    basicCount,
    clinicalCount,
    hardCount: totalQuestions - basicCount - clinicalCount
  };
}

function normalizeTotalQuestions(value?: number) {
  return Math.max(1, Math.min(200, Math.round(value ?? 50)));
}

function withPaperSlots(
  paperId: string,
  category: ExamPaperCategory,
  questions: Question[],
  startIndex: number,
  points: number
): ExamPaperQuestion[] {
  return questions.map((question, index) => ({
    id: `${paperId}_item_${startIndex + index + 1}`,
    sourceQuestionId: question.id,
    category,
    points,
    question
  }));
}

export function buildExamPaperFromQuestions(
  config: ExamPaperConfig,
  sourceQuestions: Question[],
  generatedAt = new Date().toISOString()
): ExamPaper {
  const totalQuestions = normalizeTotalQuestions(config.totalQuestions);
  const seed = config.seed ?? `${config.userId}:${generatedAt.slice(0, 10)}`;
  const candidates = sourceQuestions.filter(
    (question) => !config.tags?.length || config.tags.some((tag) => question.tags.includes(tag))
  );
  if (!candidates.length) throw new Error("没有符合条件的题目，无法生成试卷。");

  const { basicCount, clinicalCount, hardCount } = allocateQuestionCounts(totalQuestions);
  const basicPool = candidates.filter((question) => question.difficulty !== "hard" && !isClinicalQuestion(question));
  const clinicalPool = candidates.filter(isClinicalQuestion);
  const hardPool = candidates.filter((question) => question.difficulty === "hard");
  const paperId = `paper_${stableHash(`${config.userId}:${seed}:${Date.now()}`).toString(36)}`;
  const maxScore = config.maxScore ?? 100;
  const points = Number((maxScore / totalQuestions).toFixed(4));
  const basic = selectQuestions(basicPool, candidates, basicCount, `${seed}:basic`);
  const clinical = selectQuestions(clinicalPool, candidates, clinicalCount, `${seed}:clinical`);
  const hard = selectQuestions(hardPool, candidates, hardCount, `${seed}:hard`);
  const questions = [
    ...withPaperSlots(paperId, "basic", basic, 0, points),
    ...withPaperSlots(paperId, "clinical", clinical, basic.length, points),
    ...withPaperSlots(paperId, "hard", hard, basic.length + clinical.length, points)
  ];

  return {
    id: paperId,
    userId: config.userId,
    title: config.title ?? "MedForge AI 医学考试标准卷",
    durationMinutes: config.durationMinutes ?? Math.max(60, totalQuestions * 2),
    maxScore,
    questions,
    blueprint: {
      basicCount,
      clinicalCount,
      hardCount,
      ratio: { basic: 0.4, clinical: 0.4, hard: 0.2 }
    },
    generatedAt
  };
}

export async function generateExamPaper(config: ExamPaperConfig): Promise<ExamPaper> {
  const questions = await loadQuestionBank({ subject: config.subject });
  return buildExamPaperFromQuestions(config, questions);
}
