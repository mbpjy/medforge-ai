import type { DashboardStats } from "@/types";
import { mockUser } from "./user";

export const mockDashboardStats: DashboardStats = {
  userId: mockUser.id,
  todayStudyTasks: 4,
  todayReviewTasks: 7,
  totalMistakes: 18,
  englishProgress: 68,
  targetSchoolCount: 2,
  examCountdownDays: 184,
  weekStudyHours: 21.5,
  masteryRate: 64,
  trend: [
    { day: "周一", hours: 2.5, reviews: 4 },
    { day: "周二", hours: 3.2, reviews: 6 },
    { day: "周三", hours: 2.8, reviews: 5 },
    { day: "周四", hours: 4.1, reviews: 8 },
    { day: "周五", hours: 3.6, reviews: 6 },
    { day: "周六", hours: 2.9, reviews: 7 },
    { day: "周日", hours: 2.4, reviews: 4 }
  ]
};

export const mockAiStageAdvice = [
  "循环系统与药理降压药存在可联动复习空间，建议合并建立心血管专题。",
  "炎症反应错题集中在机制顺序，复习时优先画出血管反应到白细胞游出的流程。",
  "医学英语目前词汇记忆较稳，但长难句中被动结构和从句定位仍需专项练习。"
];
