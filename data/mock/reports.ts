import type { LearningReport } from "@/types";
import { mockUser } from "./user";

export const mockReports: LearningReport[] = [
  {
    id: "report_daily_001",
    userId: mockUser.id,
    period: "daily",
    title: "6 月 18 日学习总结",
    generatedAt: "2026-06-18T21:30:00.000Z",
    studyHours: 3.8,
    reviewCompletionRate: 0.78,
    mistakeCount: 3,
    englishWeaknesses: ["长难句主干定位", "inflammation 相关搭配"],
    masterySummary: "心血管专题掌握度提升，炎症机制仍需复盘流程。",
    nextSuggestions: ["完成急性炎症流程图复述", "追加 10 道高血压风险分层题", "复习 hypertension 病例句"]
  },
  {
    id: "report_weekly_001",
    userId: mockUser.id,
    period: "weekly",
    title: "第 25 周学习报告",
    generatedAt: "2026-06-16T22:00:00.000Z",
    studyHours: 21.5,
    reviewCompletionRate: 0.84,
    mistakeCount: 18,
    englishWeaknesses: ["被动语态", "医学名词后置修饰"],
    masterySummary: "生理学循环系统和药理心血管药物已建立联系，病理炎症需要再强化。",
    nextSuggestions: ["用病例串联高血压诊断与用药", "错题本按错因重做", "每晚 15 分钟医学英语复述"]
  },
  {
    id: "report_monthly_001",
    userId: mockUser.id,
    period: "monthly",
    title: "6 月阶段报告",
    generatedAt: "2026-06-30T22:00:00.000Z",
    studyHours: 86,
    reviewCompletionRate: 0.81,
    mistakeCount: 62,
    englishWeaknesses: ["专业词汇迁移", "临床病例阅读速度"],
    masterySummary: "基础医学知识点覆盖率较好，综合题的跨学科调用仍是短板。",
    nextSuggestions: ["开启内科学病例专题", "把药理作用机制绑定到适应证", "每周一次院校信息维护"]
  }
];
