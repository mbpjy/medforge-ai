import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { createReviewPlan, updateReviewAfterResult } from "@/lib/review/scheduler";
import { fromPrismaReviewTask, toPrismaMasteryLevel, toPrismaReviewStatus } from "@/repositories/mappers";
import type { KnowledgePoint, MasteryLevel, ReviewTask } from "@/types";

export class ReviewRepository {
  async ensureMistakeReviewTasks(knowledgePoints: KnowledgePoint[]): Promise<ReviewTask[]> {
    assertDatabaseConfigured();
    const tasks: ReviewTask[] = [];

    for (const knowledgePoint of knowledgePoints) {
      const task = await prisma.reviewTask.upsert({
        where: { id: `review_mistake_${knowledgePoint.userId}_${knowledgePoint.id}` },
        update: {
          status: "DUE",
          masteryLevel: "UNKNOWN",
          scheduledAt: new Date()
        },
        create: {
          id: `review_mistake_${knowledgePoint.userId}_${knowledgePoint.id}`,
          userId: knowledgePoint.userId,
          knowledgePointId: knowledgePoint.id,
          title: `错题复习：${knowledgePoint.title}`,
          subject: knowledgePoint.subject,
          stage: 1,
          masteryLevel: "UNKNOWN",
          scheduledAt: new Date(),
          status: "DUE"
        }
      });
      tasks.push(fromPrismaReviewTask(task));
    }

    return tasks;
  }

  async listByUser(userId: string): Promise<ReviewTask[]> {
    assertDatabaseConfigured();

    const tasks = await prisma.reviewTask.findMany({
      where: { userId },
      orderBy: { scheduledAt: "asc" }
    });

    return tasks.map(fromPrismaReviewTask);
  }

  async createPlanForKnowledgePoints(knowledgePoints: KnowledgePoint[]): Promise<ReviewTask[]> {
    assertDatabaseConfigured();

    const tasks = knowledgePoints.flatMap(createReviewPlan);
    const created: ReviewTask[] = [];

    for (const task of tasks) {
      const reviewTask = await prisma.reviewTask.create({
        data: {
          id: task.id,
          userId: task.userId,
          knowledgePointId: task.knowledgePointId,
          title: task.title,
          subject: task.subject,
          stage: task.stage,
          masteryLevel: toPrismaMasteryLevel(task.masteryLevel),
          scheduledAt: new Date(task.scheduledAt),
          status: toPrismaReviewStatus(task.status)
        }
      });
      created.push(fromPrismaReviewTask(reviewTask));
    }

    return created;
  }

  async completeTask(task: ReviewTask, result: MasteryLevel, userId?: string): Promise<{ completedTask: ReviewTask; nextTask: ReviewTask }> {
    assertDatabaseConfigured();
    if (!userId || task.userId !== userId) throw new Error("无权更新其他用户的复习任务。");
    const storedTask = await prisma.reviewTask.findFirst({ where: { id: task.id, userId } });
    if (!storedTask) throw new Error("复习任务不存在或不属于当前用户。");
    const trustedTask = fromPrismaReviewTask(storedTask);

    const completed = await prisma.reviewTask.update({
      where: { id: trustedTask.id },
      data: {
        status: "COMPLETED",
        masteryLevel: toPrismaMasteryLevel(result)
      }
    });

    await prisma.knowledgePoint.update({
      where: { id: trustedTask.knowledgePointId },
      data: { masteryLevel: toPrismaMasteryLevel(result) }
    });

    const nextDraft = updateReviewAfterResult(trustedTask, result);
    const next = await prisma.reviewTask.create({
      data: {
        id: nextDraft.id,
        userId: nextDraft.userId,
        knowledgePointId: nextDraft.knowledgePointId,
        title: nextDraft.title,
        subject: nextDraft.subject,
        stage: nextDraft.stage,
        masteryLevel: toPrismaMasteryLevel(nextDraft.masteryLevel),
        scheduledAt: new Date(nextDraft.scheduledAt),
        status: toPrismaReviewStatus(nextDraft.status)
      }
    });

    return {
      completedTask: fromPrismaReviewTask(completed),
      nextTask: fromPrismaReviewTask(next)
    };
  }

  async countReviewTasks() {
    assertDatabaseConfigured();
    return prisma.reviewTask.count();
  }
}

export const reviewRepository = new ReviewRepository();
