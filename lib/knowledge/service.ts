import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaKnowledgePoint, toPrismaMasteryLevel } from "@/repositories/mappers";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import type { KnowledgePoint, MasteryLevel } from "@/types";

export async function createKnowledgePoint(
  input: Omit<KnowledgePoint, "id" | "createdAt" | "updatedAt">
): Promise<KnowledgePoint> {
  const [created] = await knowledgeRepository.createMany([input]);
  return created;
}

export function listKnowledgePoints(userId?: string): Promise<KnowledgePoint[]> {
  return userId ? knowledgeRepository.listByUser(userId) : Promise.resolve([]);
}

export async function updateMasteryLevel(
  id: string,
  masteryLevel: MasteryLevel,
  userId?: string
): Promise<KnowledgePoint | null> {
  assertDatabaseConfigured();
  if (!userId) return null;
  const result = await prisma.knowledgePoint.updateMany({
    where: { id, userId },
    data: { masteryLevel: toPrismaMasteryLevel(masteryLevel) }
  });
  if (!result.count) return null;
  const point = await prisma.knowledgePoint.findUnique({ where: { id } });
  return point ? fromPrismaKnowledgePoint(point) : null;
}

export async function linkKnowledgeToFile(
  id: string,
  fileResourceId: string,
  userId?: string
): Promise<KnowledgePoint | null> {
  assertDatabaseConfigured();
  if (!userId) return null;
  const file = await prisma.fileResource.findFirst({ where: { id: fileResourceId, userId }, select: { id: true } });
  if (!file) return null;
  const result = await prisma.knowledgePoint.updateMany({ where: { id, userId }, data: { sourceFileId: file.id } });
  if (!result.count) return null;
  const point = await prisma.knowledgePoint.findUnique({ where: { id } });
  return point ? fromPrismaKnowledgePoint(point) : null;
}

export async function linkKnowledgeToQuestion(
  id: string,
  questionId: string,
  userId?: string
): Promise<KnowledgePoint | null> {
  assertDatabaseConfigured();
  if (!userId) return null;
  const point = await prisma.knowledgePoint.findFirst({ where: { id, userId } });
  if (!point) return null;
  const updated = await prisma.knowledgePoint.update({
    where: { id },
    data: { relatedQuestionIds: Array.from(new Set([...point.relatedQuestionIds, questionId])) }
  });
  return fromPrismaKnowledgePoint(updated);
}

export const vectorSearchOptions = {
  pgvector: "可将知识点 embedding 写入 PostgreSQL pgvector。",
  qdrant: "可使用独立向量服务部署。",
  pinecone: "可使用 SaaS 化云向量检索。",
  knowledgeGraph: "知识点、题目、文件和错因通过数据库关系连接。"
};
