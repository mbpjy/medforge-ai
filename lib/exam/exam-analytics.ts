import type { ExamGradingReport } from "@/lib/exam/grading-engine";
import type { PlatformExamSessionRecord } from "@/repositories/ExamPlatformRepository";
import { examPlatformRepository } from "@/repositories/ExamPlatformRepository";

export interface ExamAnalyticsReport {
  sessionId: string;
  userId: string;
  score: number;
  accuracy: number;
  mistakeDistribution: Array<{ category: string; count: number; ratio: number }>;
  subjectWeaknesses: Array<{
    subject: string;
    accuracy: number;
    wrongCount: number;
    totalCount: number;
  }>;
  timeAnalysis: {
    totalSeconds: number;
    averageSecondsPerQuestion: number;
    unansweredCount: number;
    completionRate: number;
  };
  generatedAt: string;
}

function elapsedSeconds(session: PlatformExamSessionRecord) {
  const start = new Date(session.startedAt ?? session.createdAt).getTime();
  const end = new Date(session.submittedAt ?? session.finishedAt ?? Date.now()).getTime();
  return Math.max(0, Math.round((end - start) / 1000));
}

export function generateExamAnalytics(
  session: PlatformExamSessionRecord,
  grading: ExamGradingReport
): ExamAnalyticsReport {
  const total = Math.max(1, grading.results.length);
  const mistakeCounts = new Map<string, number>();
  const subjectStats = new Map<string, { correct: number; wrong: number }>();

  for (const result of grading.results) {
    const stats = subjectStats.get(result.subject) ?? { correct: 0, wrong: 0 };
    if (result.isCorrect) stats.correct += 1;
    else stats.wrong += 1;
    subjectStats.set(result.subject, stats);
  }
  for (const result of grading.wrongQuestions) {
    const category = result.tags.find((tag) => /临床|机制|诊断|治疗|基础|药理|病理/.test(tag)) ?? result.subject;
    mistakeCounts.set(category, (mistakeCounts.get(category) ?? 0) + 1);
  }

  const totalSeconds = elapsedSeconds(session);
  return {
    sessionId: session.id,
    userId: session.userId,
    score: grading.score,
    accuracy: grading.accuracy,
    mistakeDistribution: Array.from(mistakeCounts.entries())
      .map(([category, count]) => ({ category, count, ratio: Number((count / total).toFixed(4)) }))
      .sort((left, right) => right.count - left.count),
    subjectWeaknesses: Array.from(subjectStats.entries())
      .map(([subject, stats]) => ({
        subject,
        accuracy: Number((stats.correct / Math.max(1, stats.correct + stats.wrong)).toFixed(4)),
        wrongCount: stats.wrong,
        totalCount: stats.correct + stats.wrong
      }))
      .sort((left, right) => left.accuracy - right.accuracy || right.wrongCount - left.wrongCount),
    timeAnalysis: {
      totalSeconds,
      averageSecondsPerQuestion: Math.round(totalSeconds / total),
      unansweredCount: grading.unansweredCount,
      completionRate: Number(((total - grading.unansweredCount) / total).toFixed(4))
    },
    generatedAt: new Date().toISOString()
  };
}

export async function saveExamAnalytics(session: PlatformExamSessionRecord, grading: ExamGradingReport) {
  const report = generateExamAnalytics(session, grading);
  await examPlatformRepository.saveAnalytics(session.id, session.userId, report);
  return report;
}
