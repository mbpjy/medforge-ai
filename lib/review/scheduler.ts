import type { KnowledgePoint, MasteryLevel, ReviewTask } from "@/types";

const baseIntervals = [1, 2, 4, 7, 15, 30];

function masteryMultiplier(masteryLevel: MasteryLevel) {
  if (masteryLevel === "mastered") return 1.2;
  if (masteryLevel === "fuzzy") return 0.8;
  return 0.5;
}

export function getNextReviewDate(stage: number, masteryLevel: MasteryLevel, fromDate = new Date()): Date {
  const safeStage = Math.max(1, Math.min(stage, baseIntervals.length));
  const days = Math.max(1, Math.round(baseIntervals[safeStage - 1] * masteryMultiplier(masteryLevel)));
  const next = new Date(fromDate);
  next.setDate(next.getDate() + days);
  return next;
}

export function createReviewPlan(knowledgePoint: KnowledgePoint): ReviewTask[] {
  return baseIntervals.map((_, index) => ({
    id: `review_${knowledgePoint.id}_${index + 1}`,
    userId: knowledgePoint.userId,
    knowledgePointId: knowledgePoint.id,
    title: knowledgePoint.title,
    subject: knowledgePoint.subject,
    stage: index + 1,
    masteryLevel: knowledgePoint.masteryLevel,
    scheduledAt: getNextReviewDate(index + 1, knowledgePoint.masteryLevel).toISOString(),
    status: "upcoming"
  }));
}

export function updateReviewAfterResult(task: ReviewTask, result: MasteryLevel): ReviewTask {
  const nextStage = result === "unknown" ? 1 : Math.min(task.stage + 1, baseIntervals.length);

  return {
    ...task,
    id: `${task.id}_next`,
    stage: nextStage,
    masteryLevel: result,
    scheduledAt: getNextReviewDate(nextStage, result).toISOString(),
    status: "upcoming"
  };
}
