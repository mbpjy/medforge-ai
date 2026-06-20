import type { KnowledgePoint } from "@/types";
import { mockUser } from "./user";

export const mockKnowledgePoints: KnowledgePoint[] = [
  {
    id: "kp_cardiac_output",
    userId: mockUser.id,
    title: "心输出量调节",
    subject: "生理学",
    tags: ["循环系统", "心肌收缩", "Frank-Starling"],
    importance: 5,
    masteryLevel: "fuzzy",
    sourceFileId: "file_physiology_circulation",
    relatedQuestionIds: ["q_phys_001"],
    nextReviewAt: "2026-06-18T09:30:00.000Z",
    summary: "心输出量受心率、每搏输出量、前负荷、后负荷和心肌收缩力共同影响。",
    createdAt: "2026-06-02T10:00:00.000Z",
    updatedAt: "2026-06-17T21:00:00.000Z"
  },
  {
    id: "kp_inflammation",
    userId: mockUser.id,
    title: "急性炎症反应",
    subject: "病理学",
    tags: ["血管反应", "白细胞游出", "渗出"],
    importance: 5,
    masteryLevel: "unknown",
    sourceFileId: "file_pathology_inflammation",
    relatedQuestionIds: ["q_path_001"],
    nextReviewAt: "2026-06-18T14:00:00.000Z",
    summary: "急性炎症以血管扩张、通透性增加和中性粒细胞浸润为主要特征。",
    createdAt: "2026-06-05T09:20:00.000Z",
    updatedAt: "2026-06-17T19:40:00.000Z"
  },
  {
    id: "kp_beta_blocker",
    userId: mockUser.id,
    title: "β受体阻滞剂的药理作用",
    subject: "药理学",
    tags: ["交感神经", "降压药", "心绞痛"],
    importance: 4,
    masteryLevel: "mastered",
    sourceFileId: "file_pharmacology_cv",
    relatedQuestionIds: ["q_pharm_001"],
    nextReviewAt: "2026-06-22T08:00:00.000Z",
    summary: "β受体阻滞剂可降低心率、心肌收缩力和肾素释放，适用于多类心血管疾病。",
    createdAt: "2026-06-06T11:10:00.000Z",
    updatedAt: "2026-06-16T18:30:00.000Z"
  },
  {
    id: "kp_hypertension",
    userId: mockUser.id,
    title: "原发性高血压分层管理",
    subject: "内科学",
    tags: ["心血管", "风险分层", "生活方式干预"],
    importance: 5,
    masteryLevel: "fuzzy",
    sourceFileId: "file_internal_hypertension",
    relatedQuestionIds: ["q_internal_001"],
    nextReviewAt: "2026-06-19T20:00:00.000Z",
    summary: "高血压管理需要结合血压水平、危险因素、靶器官损害和合并疾病制定方案。",
    createdAt: "2026-06-08T08:30:00.000Z",
    updatedAt: "2026-06-17T20:00:00.000Z"
  },
  {
    id: "kp_diagnosis_terms",
    userId: mockUser.id,
    title: "diagnosis / differential diagnosis",
    subject: "医学英语",
    tags: ["医学词汇", "诊断学", "长难句"],
    importance: 3,
    masteryLevel: "mastered",
    sourceFileId: "file_english_case",
    relatedQuestionIds: [],
    nextReviewAt: "2026-06-25T08:00:00.000Z",
    summary: "diagnosis 表示诊断，differential diagnosis 强调鉴别诊断过程。",
    createdAt: "2026-06-09T16:10:00.000Z",
    updatedAt: "2026-06-17T17:10:00.000Z"
  }
];

export const subjects = [
  "解剖学",
  "生理学",
  "病理学",
  "药理学",
  "生物化学",
  "内科学",
  "外科学",
  "诊断学",
  "医学英语",
  "考研综合"
];
