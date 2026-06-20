import { buildExamGenerationContext, generateExamQuestions, type ExamQuestionGenerationOptions } from "@/lib/exam/question-generator";
import type { LearningPath } from "@/lib/learning/path";
import type { UserLearningProfile } from "@/lib/learning/profile";
import type { KnowledgePoint, Question, QuestionDifficulty, QuestionType } from "@/types";

export interface MockExamConfig extends ExamQuestionGenerationOptions {
  title?: string;
  durationMinutes?: number;
  totalScore?: number;
  sections?: Array<{
    title: string;
    count: number;
    difficulty?: QuestionDifficulty | "adaptive";
    questionType?: QuestionType | "mixed";
    focus?: ExamQuestionGenerationOptions["focus"];
  }>;
}

export interface MockExamSection {
  id: string;
  title: string;
  questions: Question[];
  scorePerQuestion: number;
}

export interface MockExam {
  id: string;
  userId: string;
  title: string;
  generatedAt: string;
  durationMinutes: number;
  totalScore: number;
  sections: MockExamSection[];
  profileSnapshot: UserLearningProfile;
  learningPathSnapshot: LearningPath;
  examBlueprint: {
    weakestSubjects: string[];
    riskKnowledgePoints: string[];
    requiredReviewKnowledgePoints: string[];
    focusMode: ExamQuestionGenerationOptions["focus"];
  };
}

export interface MockExamSubmission {
  examId: string;
  answers: Array<{
    questionId: string;
    selectedOptionIds: string[];
  }>;
  submittedAt?: string;
}

export interface QuestionScore {
  questionId: string;
  isCorrect: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  score: number;
  maxScore: number;
}

export interface SubjectScore {
  subject: string;
  score: number;
  maxScore: number;
  accuracy: number;
}

export interface MockExamScoreReport {
  examId: string;
  submittedAt: string;
  totalScore: number;
  maxScore: number;
  accuracy: number;
  questionScores: QuestionScore[];
  subjectScores: SubjectScore[];
}

export interface MistakeAttribution {
  questionId: string;
  subject: string;
  relatedKnowledgePointIds: string[];
  reason: string;
  severity: "low" | "medium" | "high";
}

export interface ScoreImprovementPlan {
  prioritySubjects: string[];
  mustReviewKnowledgePointIds: string[];
  nextActions: string[];
}

export interface ExamAbilityAssessment {
  overallLevel: "foundation" | "developing" | "competent" | "strong";
  subjectReadiness: SubjectScore[];
  weakPointLoad: number;
  timePressureRisk: "low" | "medium" | "high";
  improvementPlan: ScoreImprovementPlan;
}

function clampCount(count?: number) {
  return Math.max(1, Math.min(80, Math.round(count ?? 20)));
}

function normalizeScore(value: number) {
  return Math.max(0, Number(value.toFixed(2)));
}

function isSameAnswer(left: string[], right: string[]) {
  return [...left].sort().join("|") === [...right].sort().join("|");
}

function flattenQuestions(exam: MockExam) {
  return exam.sections.flatMap((section) =>
    section.questions.map((question) => ({
      section,
      question
    }))
  );
}

function buildSectionsConfig(config: MockExamConfig) {
  if (config.sections?.length) return config.sections;

  const count = clampCount(config.count);
  const first = Math.ceil(count * 0.45);
  const second = Math.ceil(count * 0.35);
  const third = Math.max(0, count - first - second);

  return [
    {
      title: "薄弱学科基础题",
      count: first,
      difficulty: config.difficulty ?? "adaptive",
      questionType: config.questionType ?? "mixed",
      focus: "weak-points" as const
    },
    {
      title: "遗忘风险强化题",
      count: second,
      difficulty: config.difficulty ?? "adaptive",
      questionType: config.questionType ?? "mixed",
      focus: "memory-risk" as const
    },
    {
      title: "知识图谱综合题",
      count: third,
      difficulty: config.difficulty ?? "adaptive",
      questionType: config.questionType ?? "mixed",
      focus: "knowledge-graph" as const
    }
  ].filter((section) => section.count > 0);
}

function distributeScore(totalScore: number, sections: Array<{ questions: Question[] }>) {
  const totalQuestions = Math.max(1, sections.reduce((sum, section) => sum + section.questions.length, 0));
  return normalizeScore(totalScore / totalQuestions);
}

function buildQuestionMap(exam: MockExam) {
  return new Map(flattenQuestions(exam).map(({ section, question }) => [question.id, { section, question }]));
}

function groupSubjectScores(questionScores: QuestionScore[], exam: MockExam): SubjectScore[] {
  const questionMap = buildQuestionMap(exam);
  const grouped = new Map<string, { score: number; maxScore: number }>();

  for (const item of questionScores) {
    const question = questionMap.get(item.questionId)?.question;
    const subject = question?.subject ?? "未分类";
    const current = grouped.get(subject) ?? { score: 0, maxScore: 0 };
    current.score += item.score;
    current.maxScore += item.maxScore;
    grouped.set(subject, current);
  }

  return Array.from(grouped.entries())
    .map(([subject, item]) => ({
      subject,
      score: normalizeScore(item.score),
      maxScore: normalizeScore(item.maxScore),
      accuracy: item.maxScore ? normalizeScore(item.score / item.maxScore) : 0
    }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

function mistakeSeverity(question: Question, selectedOptionIds: string[]) {
  if (!selectedOptionIds.length) return "high";
  if (question.difficulty === "hard") return "high";
  if (question.difficulty === "medium") return "medium";
  return "low";
}

function mistakeReason(question: Question, selectedOptionIds: string[]) {
  if (!selectedOptionIds.length) return "未作答：考试节奏或知识提取失败";
  if (question.relatedKnowledgePointIds.length > 1) return "知识图谱关联混淆：多个相关考点未能区分";
  if (question.difficulty === "hard") return "综合推理不足：高难度题需要机制链条和题眼判断";
  return "基础概念不稳：需要回到知识点定义和典型题眼";
}

function unique(items: string[]) {
  return Array.from(new Set(items.filter(Boolean)));
}

export async function createMockExam(userId: string, config: MockExamConfig = {}): Promise<MockExam> {
  const context = await buildExamGenerationContext(userId, {
    count: clampCount(config.count),
    difficulty: config.difficulty ?? "adaptive",
    questionType: config.questionType ?? "mixed",
    focus: config.focus ?? "simulation",
    useAI: config.useAI
  });
  const sectionsConfig = buildSectionsConfig(config);
  const generatedSections = await Promise.all(
    sectionsConfig.map(async (section, index) => ({
      id: `section_${index + 1}`,
      title: section.title,
      questions: await generateExamQuestions(userId, {
        count: section.count,
        difficulty: section.difficulty ?? config.difficulty ?? "adaptive",
        questionType: section.questionType ?? config.questionType ?? "mixed",
        focus: section.focus ?? config.focus ?? "simulation",
        useAI: config.useAI
      })
    }))
  );
  const totalScore = config.totalScore ?? 100;
  const scorePerQuestion = distributeScore(totalScore, generatedSections);

  return {
    id: `mock_exam_${Date.now()}`,
    userId,
    title: config.title ?? "MedForge AI 医学模拟考试",
    generatedAt: new Date().toISOString(),
    durationMinutes: config.durationMinutes ?? Math.max(30, generatedSections.reduce((sum, section) => sum + section.questions.length, 0) * 2),
    totalScore,
    sections: generatedSections.map((section) => ({
      ...section,
      scorePerQuestion
    })),
    profileSnapshot: context.profile,
    learningPathSnapshot: context.learningPath,
    examBlueprint: {
      weakestSubjects: context.profile.weakestSubjects,
      riskKnowledgePoints: context.profile.riskKnowledgePoints,
      requiredReviewKnowledgePoints: context.learningPath.requiredReviewKnowledgePoints,
      focusMode: config.focus ?? "simulation"
    }
  };
}

export function scoreMockExam(exam: MockExam, submission: MockExamSubmission): MockExamScoreReport {
  const questionMap = buildQuestionMap(exam);
  const answerMap = new Map(submission.answers.map((answer) => [answer.questionId, answer.selectedOptionIds]));
  const questionScores = flattenQuestions(exam).map(({ section, question }) => {
    const selectedOptionIds = answerMap.get(question.id) ?? [];
    const isCorrect = isSameAnswer(selectedOptionIds, question.correctOptionIds);
    const score = isCorrect ? section.scorePerQuestion : 0;

    return {
      questionId: question.id,
      isCorrect,
      selectedOptionIds,
      correctOptionIds: question.correctOptionIds,
      score: normalizeScore(score),
      maxScore: normalizeScore(section.scorePerQuestion)
    };
  });
  const totalScore = normalizeScore(questionScores.reduce((sum, item) => sum + item.score, 0));
  const maxScore = normalizeScore(questionScores.reduce((sum, item) => sum + item.maxScore, 0));

  return {
    examId: exam.id,
    submittedAt: submission.submittedAt ?? new Date().toISOString(),
    totalScore,
    maxScore,
    accuracy: maxScore ? normalizeScore(totalScore / maxScore) : 0,
    questionScores,
    subjectScores: groupSubjectScores(questionScores, exam)
  };
}

export function analyzeExamMistakes(exam: MockExam, scoreReport: MockExamScoreReport): MistakeAttribution[] {
  const questionMap = buildQuestionMap(exam);

  return scoreReport.questionScores
    .filter((item) => !item.isCorrect)
    .map((item) => {
      const question = questionMap.get(item.questionId)?.question;

      return {
        questionId: item.questionId,
        subject: question?.subject ?? "未分类",
        relatedKnowledgePointIds: question?.relatedKnowledgePointIds ?? [],
        reason: question ? mistakeReason(question, item.selectedOptionIds) : "题目不存在，无法归因",
        severity: question ? mistakeSeverity(question, item.selectedOptionIds) : "high"
      };
    });
}

export function buildScoreImprovementPlan(
  exam: MockExam,
  scoreReport: MockExamScoreReport,
  mistakes: MistakeAttribution[] = analyzeExamMistakes(exam, scoreReport)
): ScoreImprovementPlan {
  const weakSubjects = scoreReport.subjectScores
    .filter((item) => item.accuracy < 0.75)
    .map((item) => item.subject);
  const severeMistakes = mistakes.filter((item) => item.severity !== "low");
  const mustReviewKnowledgePointIds = unique([
    ...severeMistakes.flatMap((item) => item.relatedKnowledgePointIds),
    ...exam.examBlueprint.riskKnowledgePoints
      .map((title) => flattenQuestions(exam)
        .find(({ question }) => question.stem.includes(title) || question.analysis.includes(title))
        ?.question.relatedKnowledgePointIds[0])
      .filter((item): item is string => Boolean(item))
  ]).slice(0, 12);

  return {
    prioritySubjects: unique([...weakSubjects, ...exam.examBlueprint.weakestSubjects]).slice(0, 5),
    mustReviewKnowledgePointIds,
    nextActions: [
      ...severeMistakes.slice(0, 3).map((item) => `复盘错题 ${item.questionId}：${item.reason}`),
      ...exam.learningPathSnapshot.requiredReviewKnowledgePoints.slice(0, 3).map((title) => `完成高风险知识点复习：${title}`),
      "用错题关联知识点重新生成一组 10 题强化训练。"
    ].slice(0, 8)
  };
}

export function evaluateExamAbility(
  exam: MockExam,
  scoreReport: MockExamScoreReport,
  mistakes: MistakeAttribution[] = analyzeExamMistakes(exam, scoreReport)
): ExamAbilityAssessment {
  const improvementPlan = buildScoreImprovementPlan(exam, scoreReport, mistakes);
  const highSeverityMistakes = mistakes.filter((item) => item.severity === "high").length;
  const unansweredCount = scoreReport.questionScores.filter((item) => item.selectedOptionIds.length === 0).length;
  const overallLevel =
    scoreReport.accuracy >= 0.85
      ? "strong"
      : scoreReport.accuracy >= 0.7
        ? "competent"
        : scoreReport.accuracy >= 0.5
          ? "developing"
          : "foundation";
  const timePressureRisk =
    unansweredCount >= 3 || unansweredCount / Math.max(1, scoreReport.questionScores.length) >= 0.2
      ? "high"
      : unansweredCount > 0
        ? "medium"
        : "low";

  return {
    overallLevel,
    subjectReadiness: scoreReport.subjectScores,
    weakPointLoad: highSeverityMistakes + improvementPlan.mustReviewKnowledgePointIds.length,
    timePressureRisk,
    improvementPlan
  };
}
