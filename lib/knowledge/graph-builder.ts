import type { KnowledgePoint, MasteryLevel } from "@/types";

export interface KnowledgeNode {
  id: string;
  title: string;
  subject: string;
  relatedNodes: string[];
  masteryLevel: number;
}

export interface KnowledgeGraphOptions {
  maxRelatedNodes?: number;
}

export interface KnowledgeSearchResult {
  node: KnowledgeNode;
  score: number;
}

const defaultMaxRelatedNodes = 6;

const masteryLevelScore: Record<MasteryLevel, number> = {
  mastered: 100,
  fuzzy: 55,
  unknown: 15
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function tokenize(value: string) {
  return Array.from(
    new Set(
      normalizeText(value)
        .split(/\s+/)
        .map((item) => item.trim())
        .filter((item) => item.length >= 2)
    )
  );
}

function overlapCount(left: string[], right: string[]) {
  const rightSet = new Set(right);
  return left.filter((item) => rightSet.has(item)).length;
}

function scoreRelation(source: KnowledgePoint, target: KnowledgePoint) {
  if (source.id === target.id) return 0;

  const sharedTags = overlapCount(source.tags, target.tags);
  const sharedQuestions = overlapCount(source.relatedQuestionIds, target.relatedQuestionIds);
  const sourceTokens = tokenize(`${source.title} ${source.summary}`);
  const targetTokens = tokenize(`${target.title} ${target.summary}`);
  const sharedTokens = overlapCount(sourceTokens, targetTokens);
  const sameSubjectScore = source.subject && source.subject === target.subject ? 3 : 0;
  const sameFileScore = source.sourceFileId && source.sourceFileId === target.sourceFileId ? 2 : 0;

  return sameSubjectScore + sameFileScore + sharedTags * 2 + sharedQuestions * 3 + Math.min(3, sharedTokens);
}

export function toKnowledgeNode(knowledgePoint: KnowledgePoint, relatedNodes: string[] = []): KnowledgeNode {
  return {
    id: knowledgePoint.id,
    title: knowledgePoint.title,
    subject: knowledgePoint.subject,
    relatedNodes,
    masteryLevel: masteryLevelScore[knowledgePoint.masteryLevel]
  };
}

export function buildKnowledgeGraph(
  knowledgePoints: KnowledgePoint[],
  options: KnowledgeGraphOptions = {}
): KnowledgeNode[] {
  const maxRelatedNodes = options.maxRelatedNodes ?? defaultMaxRelatedNodes;

  return knowledgePoints.map((knowledgePoint) => {
    const relatedNodes = knowledgePoints
      .map((candidate) => ({
        id: candidate.id,
        score: scoreRelation(knowledgePoint, candidate)
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxRelatedNodes)
      .map((item) => item.id);

    return toKnowledgeNode(knowledgePoint, relatedNodes);
  });
}

export function findKnowledgeNode(nodes: KnowledgeNode[], id: string) {
  return nodes.find((node) => node.id === id) ?? null;
}

export function getRelatedKnowledgeNodes(nodes: KnowledgeNode[], id: string): KnowledgeNode[] {
  const node = findKnowledgeNode(nodes, id);
  if (!node) return [];

  return node.relatedNodes
    .map((relatedId) => findKnowledgeNode(nodes, relatedId))
    .filter((relatedNode): relatedNode is KnowledgeNode => Boolean(relatedNode));
}

export function searchKnowledgeGraph(query: string, nodes: KnowledgeNode[], limit = 5): KnowledgeSearchResult[] {
  const queryTokens = tokenize(query);
  if (!queryTokens.length) return [];

  return nodes
    .map((node) => {
      const titleTokens = tokenize(node.title);
      const subjectTokens = tokenize(node.subject);
      const titleScore = overlapCount(queryTokens, titleTokens) * 3;
      const subjectScore = overlapCount(queryTokens, subjectTokens) * 2;
      const masteryBoost = node.masteryLevel < 60 ? 1 : 0;

      return {
        node,
        score: titleScore + subjectScore + masteryBoost
      };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function getMemoryReinforcementNodes(nodes: KnowledgeNode[], limit = 5): KnowledgeNode[] {
  return [...nodes]
    .sort((a, b) => a.masteryLevel - b.masteryLevel || b.relatedNodes.length - a.relatedNodes.length)
    .slice(0, limit);
}
