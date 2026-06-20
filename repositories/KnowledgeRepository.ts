import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaKnowledgePoint, toPrismaMasteryLevel } from "@/repositories/mappers";
import type { KnowledgePoint } from "@/types";

export type CreateKnowledgeInput = Omit<KnowledgePoint, "id" | "createdAt" | "updatedAt"> & {
  id?: string;
};

export class KnowledgeRepository {
  async listByUser(userId: string): Promise<KnowledgePoint[]> {
    assertDatabaseConfigured();

    const knowledgePoints = await prisma.knowledgePoint.findMany({
      where: { userId },
      orderBy: [{ importance: "desc" }, { updatedAt: "desc" }]
    });

    return knowledgePoints.map(fromPrismaKnowledgePoint);
  }

  async listByFile(fileResourceId: string): Promise<KnowledgePoint[]> {
    assertDatabaseConfigured();

    const knowledgePoints = await prisma.knowledgePoint.findMany({
      where: { sourceFileId: fileResourceId },
      orderBy: { createdAt: "asc" }
    });

    return knowledgePoints.map(fromPrismaKnowledgePoint);
  }

  async createMany(inputs: CreateKnowledgeInput[]): Promise<KnowledgePoint[]> {
    assertDatabaseConfigured();

    const created = [];

    for (const input of inputs) {
      const knowledgePoint = await prisma.knowledgePoint.create({
        data: {
          userId: input.userId,
          title: input.title,
          subject: input.subject,
          tags: input.tags,
          importance: input.importance,
          masteryLevel: toPrismaMasteryLevel(input.masteryLevel),
          sourceFileId: input.sourceFileId,
          relatedQuestionIds: input.relatedQuestionIds,
          nextReviewAt: input.nextReviewAt ? new Date(input.nextReviewAt) : null,
          summary: input.summary
        }
      });
      created.push(fromPrismaKnowledgePoint(knowledgePoint));
    }

    return created;
  }

  async updateMasteryLevel(id: string, masteryLevel: KnowledgePoint["masteryLevel"]): Promise<KnowledgePoint> {
    assertDatabaseConfigured();

    const knowledgePoint = await prisma.knowledgePoint.update({
      where: { id },
      data: { masteryLevel: toPrismaMasteryLevel(masteryLevel) }
    });

    return fromPrismaKnowledgePoint(knowledgePoint);
  }

  async countKnowledgePoints() {
    assertDatabaseConfigured();
    return prisma.knowledgePoint.count();
  }

  async countMasteredKnowledgePoints() {
    assertDatabaseConfigured();
    return prisma.knowledgePoint.count({
      where: { masteryLevel: "MASTERED" }
    });
  }
}

export const knowledgeRepository = new KnowledgeRepository();
