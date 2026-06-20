import type { ReviewTask } from "@/types";
import { mockUser } from "./user";

export const mockReviewTasks: ReviewTask[] = [
  {
    id: "review_001",
    userId: mockUser.id,
    knowledgePointId: "kp_cardiac_output",
    title: "心输出量调节",
    subject: "生理学",
    stage: 2,
    masteryLevel: "fuzzy",
    scheduledAt: "2026-06-18T09:30:00.000Z",
    status: "due"
  },
  {
    id: "review_002",
    userId: mockUser.id,
    knowledgePointId: "kp_inflammation",
    title: "急性炎症反应",
    subject: "病理学",
    stage: 1,
    masteryLevel: "unknown",
    scheduledAt: "2026-06-17T20:00:00.000Z",
    status: "overdue"
  },
  {
    id: "review_003",
    userId: mockUser.id,
    knowledgePointId: "kp_hypertension",
    title: "原发性高血压分层管理",
    subject: "内科学",
    stage: 3,
    masteryLevel: "fuzzy",
    scheduledAt: "2026-06-19T20:00:00.000Z",
    status: "upcoming"
  },
  {
    id: "review_004",
    userId: mockUser.id,
    knowledgePointId: "kp_beta_blocker",
    title: "β受体阻滞剂的药理作用",
    subject: "药理学",
    stage: 4,
    masteryLevel: "mastered",
    scheduledAt: "2026-06-22T08:00:00.000Z",
    status: "upcoming"
  }
];
