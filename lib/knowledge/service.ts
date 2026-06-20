import type { KnowledgePoint, MasteryLevel } from "@/types";

let knowledgeStore: KnowledgePoint[] = [];

export function createKnowledgePoint(input: Omit<KnowledgePoint, "id" | "createdAt" | "updatedAt">): KnowledgePoint {
  const now = new Date().toISOString();
  const knowledgePoint: KnowledgePoint = {
    ...input,
    id: `kp_${Date.now()}`,
    createdAt: now,
    updatedAt: now
  };

  knowledgeStore = [knowledgePoint, ...knowledgeStore];
  return knowledgePoint;
}

export function listKnowledgePoints(userId?: string): KnowledgePoint[] {
  return userId ? knowledgeStore.filter((item) => item.userId === userId) : knowledgeStore;
}

export function updateMasteryLevel(id: string, masteryLevel: MasteryLevel): KnowledgePoint | null {
  let updated: KnowledgePoint | null = null;
  knowledgeStore = knowledgeStore.map((item) => {
    if (item.id !== id) return item;
    updated = { ...item, masteryLevel, updatedAt: new Date().toISOString() };
    return updated;
  });

  return updated;
}

export function linkKnowledgeToFile(id: string, fileResourceId: string): KnowledgePoint | null {
  let updated: KnowledgePoint | null = null;
  knowledgeStore = knowledgeStore.map((item) => {
    if (item.id !== id) return item;
    updated = { ...item, sourceFileId: fileResourceId, updatedAt: new Date().toISOString() };
    return updated;
  });

  return updated;
}

export function linkKnowledgeToQuestion(id: string, questionId: string): KnowledgePoint | null {
  let updated: KnowledgePoint | null = null;
  knowledgeStore = knowledgeStore.map((item) => {
    if (item.id !== id) return item;
    const relatedQuestionIds = Array.from(new Set([...item.relatedQuestionIds, questionId]));
    updated = { ...item, relatedQuestionIds, updatedAt: new Date().toISOString() };
    return updated;
  });

  return updated;
}

export const vectorSearchOptions = {
  pgvector: "后续可把知识点 embedding 写入 PostgreSQL pgvector。",
  qdrant: "适合独立向量服务部署。",
  pinecone: "适合 SaaS 化云向量检索。",
  knowledgeGraph: "可扩展为知识点、题目、文件、错因之间的图谱关系。"
};
