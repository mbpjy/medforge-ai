import type { ExamGradingReport } from "@/lib/exam/grading-engine";
import type { PlatformExamSessionRecord } from "@/repositories/ExamPlatformRepository";
import { examPlatformRepository } from "@/repositories/ExamPlatformRepository";

export interface RankingEntry {
  rank: number;
  userId: string;
  sessionId: string;
  score: number;
  maxScore: number;
  accuracy: number;
  durationSeconds: number;
  finishedAt: string;
}

function sessionDuration(session: PlatformExamSessionRecord) {
  const start = new Date(session.startedAt ?? session.createdAt).getTime();
  const end = new Date(session.submittedAt ?? session.finishedAt ?? Date.now()).getTime();
  return Math.max(0, Math.round((end - start) / 1000));
}

export async function recordRankingResult(session: PlatformExamSessionRecord, grading: ExamGradingReport) {
  return examPlatformRepository.saveBestLeaderboardEntry({
    examKey: session.examKey,
    sessionId: session.id,
    userId: session.userId,
    score: grading.score,
    maxScore: grading.maxScore,
    accuracy: grading.accuracy,
    durationSeconds: sessionDuration(session)
  });
}

export async function getExamRanking(examKey: string, limit = 100): Promise<RankingEntry[]> {
  const entries = await examPlatformRepository.listLeaderboard(examKey, limit);
  return entries.map((entry, index) => ({
    rank: index + 1,
    userId: entry.userId,
    sessionId: entry.sessionId,
    score: entry.score,
    maxScore: entry.maxScore,
    accuracy: entry.accuracy,
    durationSeconds: entry.durationSeconds,
    finishedAt: entry.finishedAt.toISOString()
  }));
}
