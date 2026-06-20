import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import type { DashboardStats, LearningReport, ReviewStatus } from "@/types";

const periods: Array<LearningReport["period"]> = ["daily", "weekly", "monthly"];

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function endOfToday() {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date;
}

function startDaysAgo(days: number) {
  const date = startOfToday();
  date.setDate(date.getDate() - days);
  return date;
}

function reviewStatusFromSchedule(status: string, scheduledAt: Date): ReviewStatus {
  if (status === "COMPLETED") return "completed";
  const now = Date.now();
  if (scheduledAt.getTime() < startOfToday().getTime()) return "overdue";
  if (scheduledAt.getTime() <= endOfToday().getTime()) return "due";
  return "upcoming";
}

export class ReportRepository {
  async getDashboardStats(userId: string): Promise<DashboardStats> {
    assertDatabaseConfigured();

    const [todayTasks, dueReviewTasks, totalMistakes, filesCount, targetSchoolCount, knowledgeCount, masteredKnowledgeCount, trendRows] =
      await Promise.all([
        prisma.reviewTask.count({
          where: {
            userId,
            status: { not: "COMPLETED" },
            scheduledAt: { lte: endOfToday() }
          }
        }),
        prisma.reviewTask.count({
          where: {
            userId,
            status: { not: "COMPLETED" },
            scheduledAt: { gte: startOfToday(), lte: endOfToday() }
          }
        }),
        prisma.userQuestionRecord.count({ where: { userId, isCorrect: false } }),
        prisma.fileResource.count({ where: { userId } }),
        prisma.userSchoolTarget.count({ where: { userId } }),
        prisma.knowledgePoint.count({ where: { userId } }),
        prisma.knowledgePoint.count({ where: { userId, masteryLevel: "MASTERED" } }),
        prisma.reviewTask.findMany({
          where: {
            userId,
            scheduledAt: { gte: startDaysAgo(6), lte: endOfToday() }
          },
          select: { scheduledAt: true, status: true }
        })
      ]);

    const trend = Array.from({ length: 7 }, (_, index) => {
      const date = startDaysAgo(6 - index);
      const key = date.toLocaleDateString("zh-CN", { weekday: "short" });
      const rows = trendRows.filter((row) => row.scheduledAt.toDateString() === date.toDateString());

      return {
        day: key,
        hours: rows.filter((row) => row.status === "COMPLETED").length,
        reviews: rows.length
      };
    });
    const completedReviewsThisWeek = trendRows.filter((row) => row.status === "COMPLETED").length;

    return {
      userId,
      todayStudyTasks: todayTasks,
      todayReviewTasks: dueReviewTasks,
      totalMistakes,
      englishProgress: knowledgeCount ? Math.round((masteredKnowledgeCount / knowledgeCount) * 100) : 0,
      targetSchoolCount,
      examCountdownDays: 0,
      weekStudyHours: completedReviewsThisWeek,
      masteryRate: knowledgeCount ? Math.round((masteredKnowledgeCount / knowledgeCount) * 100) : 0,
      trend
    };
  }

  async buildLearningReports(userId: string): Promise<LearningReport[]> {
    assertDatabaseConfigured();

    const [knowledgeCount, masteredKnowledgeCount, reviewTasks, mistakes] = await Promise.all([
      prisma.knowledgePoint.count({ where: { userId } }),
      prisma.knowledgePoint.count({ where: { userId, masteryLevel: "MASTERED" } }),
      prisma.reviewTask.findMany({ where: { userId }, select: { status: true, scheduledAt: true } }),
      prisma.userQuestionRecord.count({ where: { userId, isCorrect: false } })
    ]);
    const completedReviews = reviewTasks.filter((task) => reviewStatusFromSchedule(task.status, task.scheduledAt) === "completed").length;
    const reviewCompletionRate = reviewTasks.length ? completedReviews / reviewTasks.length : 0;
    const masteryRate = knowledgeCount ? Math.round((masteredKnowledgeCount / knowledgeCount) * 100) : 0;
    const now = new Date().toISOString();

    return periods.map((period) => ({
      id: `computed-${period}`,
      userId,
      period,
      title: `${period === "daily" ? "每日" : period === "weekly" ? "每周" : "每月"}真实学习报告`,
      generatedAt: now,
      studyHours: completedReviews,
      reviewCompletionRate,
      mistakeCount: mistakes,
      englishWeaknesses: [],
      masterySummary: `当前知识点 ${knowledgeCount} 个，已掌握 ${masteredKnowledgeCount} 个，掌握率 ${masteryRate}%。`,
      nextSuggestions: [
        "优先完成今日到期复习任务。",
        "继续上传资料沉淀知识点。",
        "针对错题记录回查关联知识点。"
      ]
    }));
  }
}

export const reportRepository = new ReportRepository();
