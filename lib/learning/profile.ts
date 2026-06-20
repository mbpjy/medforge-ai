import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import type { KnowledgePoint, Question, ReviewTask, UserQuestionRecord } from "@/types";

export interface UserLearningProfile {
  weakestSubjects: string[];
  strongestSubjects: string[];
  errorPatterns: string[];
  masteryTrend: number[];
  riskKnowledgePoints: string[];
}

export interface LearningProfileInput {
  knowledgePoints: KnowledgePoint[];
  questionRecords: UserQuestionRecord[];
  reviewTasks: ReviewTask[];
  questions?: Question[];
  referenceDate?: Date;
}

const masteryScore: Record<KnowledgePoint["masteryLevel"], number> = {
  mastered: 1,
  fuzzy: 0.55,
  unknown: 0.15
};

function dayStart(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function dayEnd(date: Date) {
  const next = new Date(date);
  next.setHours(23, 59, 59, 999);
  return next;
}

function safeDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function groupQuestionsById(questions: Question[] = []) {
  return new Map(questions.map((question) => [question.id, question]));
}

function buildSubjectScores(knowledgePoints: KnowledgePoint[], wrongRecords: UserQuestionRecord[], questions: Question[] = []) {
  const questionById = groupQuestionsById(questions);
  const wrongCountBySubject = new Map<string, number>();

  for (const record of wrongRecords) {
    const subject = questionById.get(record.questionId)?.subject;
    if (!subject) continue;
    wrongCountBySubject.set(subject, (wrongCountBySubject.get(subject) ?? 0) + 1);
  }

  const grouped = new Map<string, { total: number; weight: number; count: number }>();

  for (const point of knowledgePoints) {
    const subject = point.subject || "未分类";
    const importanceWeight = Math.max(1, point.importance);
    const current = grouped.get(subject) ?? { total: 0, weight: 0, count: 0 };
    current.total += masteryScore[point.masteryLevel] * importanceWeight;
    current.weight += importanceWeight;
    current.count += 1;
    grouped.set(subject, current);
  }

  return Array.from(grouped.entries())
    .map(([subject, item]) => {
      const wrongPenalty = Math.min(0.3, (wrongCountBySubject.get(subject) ?? 0) * 0.05);
      const score = item.weight ? Math.max(0, item.total / item.weight - wrongPenalty) : 0;

      return { subject, score, count: item.count };
    })
    .filter((item) => item.count > 0);
}

function buildErrorPatterns(records: UserQuestionRecord[]) {
  const wrongRecords = records.filter((record) => !record.isCorrect);
  const counts = new Map<string, number>();

  for (const record of wrongRecords) {
    const reason = record.mistakeReason?.trim() || "未分类错题";
    counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([reason, count]) => `${reason}：${count} 次`);
}

function buildMasteryTrend(knowledgePoints: KnowledgePoint[], referenceDate: Date) {
  const start = dayStart(referenceDate);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() - (6 - index));
    const end = dayEnd(date);
    const visiblePoints = knowledgePoints.filter((point) => safeDate(point.createdAt).getTime() <= end.getTime());

    if (!visiblePoints.length) return 0;

    const mastered = visiblePoints.filter(
      (point) => point.masteryLevel === "mastered" && safeDate(point.updatedAt).getTime() <= end.getTime()
    );

    return Math.round((mastered.length / visiblePoints.length) * 100);
  });
}

function reviewCompletionRate(reviewTasks: ReviewTask[]) {
  if (!reviewTasks.length) return 1;

  return reviewTasks.filter((task) => task.status === "completed").length / reviewTasks.length;
}

function buildRiskKnowledgePoints(
  knowledgePoints: KnowledgePoint[],
  reviewTasks: ReviewTask[],
  records: UserQuestionRecord[],
  questions: Question[] = [],
  referenceDate: Date
) {
  const questionById = groupQuestionsById(questions);
  const wrongQuestionIds = new Set(records.filter((record) => !record.isCorrect).map((record) => record.questionId));
  const wrongRelatedKnowledgeIds = new Set<string>();
  const reviewByKnowledgeId = new Map<string, ReviewTask[]>();
  const now = referenceDate.getTime();
  const completionRate = reviewCompletionRate(reviewTasks);

  for (const record of records) {
    if (record.isCorrect) continue;
    const question = questionById.get(record.questionId);
    for (const id of question?.relatedKnowledgePointIds ?? []) {
      wrongRelatedKnowledgeIds.add(id);
    }
  }

  for (const task of reviewTasks) {
    const tasks = reviewByKnowledgeId.get(task.knowledgePointId) ?? [];
    tasks.push(task);
    reviewByKnowledgeId.set(task.knowledgePointId, tasks);
  }

  return knowledgePoints
    .map((point) => {
      const tasks = reviewByKnowledgeId.get(point.id) ?? [];
      const overdueCount = tasks.filter((task) => task.status === "overdue" || (task.status !== "completed" && safeDate(task.scheduledAt).getTime() < now)).length;
      const linkedWrongCount = point.relatedQuestionIds.filter((questionId) => wrongQuestionIds.has(questionId)).length;
      const nextReviewAt = safeDate(point.nextReviewAt).getTime();
      const isReviewDue = nextReviewAt <= now;
      const masteryRisk = point.masteryLevel === "unknown" ? 3 : point.masteryLevel === "fuzzy" ? 2 : 0;
      const importanceRisk = point.importance >= 4 ? 1.5 : point.importance >= 3 ? 1 : 0.5;
      const reviewRisk = overdueCount * 1.25 + (isReviewDue ? 1 : 0) + (completionRate < 0.65 ? 1 : 0);
      const questionRisk = linkedWrongCount * 1.5 + (wrongRelatedKnowledgeIds.has(point.id) ? 2 : 0);

      return {
        title: point.title,
        score: masteryRisk + importanceRisk + reviewRisk + questionRisk
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((item) => item.title);
}

export function buildUserLearningProfile(input: LearningProfileInput): UserLearningProfile {
  const knowledgePoints = input.knowledgePoints;
  const questionRecords = input.questionRecords;
  const reviewTasks = input.reviewTasks;
  const questions = input.questions ?? [];
  const referenceDate = input.referenceDate ?? new Date();
  const wrongRecords = questionRecords.filter((record) => !record.isCorrect);
  const subjectScores = buildSubjectScores(knowledgePoints, wrongRecords, questions);
  const weakestSubjects = [...subjectScores]
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((item) => item.subject);
  const strongestSubjects = [...subjectScores]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.subject);

  return {
    weakestSubjects,
    strongestSubjects,
    errorPatterns: buildErrorPatterns(questionRecords),
    masteryTrend: buildMasteryTrend(knowledgePoints, referenceDate),
    riskKnowledgePoints: buildRiskKnowledgePoints(knowledgePoints, reviewTasks, questionRecords, questions, referenceDate)
  };
}

export async function getUserLearningProfile(userId: string): Promise<UserLearningProfile> {
  const [knowledgePoints, questionRecords, reviewTasks, questions] = await Promise.all([
    knowledgeRepository.listByUser(userId),
    questionRepository.listRecordsByUser(userId),
    reviewRepository.listByUser(userId),
    questionRepository.listQuestions()
  ]);

  return buildUserLearningProfile({
    knowledgePoints,
    questionRecords,
    reviewTasks,
    questions
  });
}
