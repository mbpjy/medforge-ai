import type { RAGContext } from "@/lib/rag/orchestrator";
import { buildContext } from "@/lib/rag/orchestrator";
import type { ExamPaper } from "@/lib/exam/paper-generator";
import { assessTrustFromContext, type ConfidenceScore } from "@/lib/trust/confidence-engine";

export interface SubmittedExamAnswer {
  paperQuestionId: string;
  selectedOptionIds: string[];
}

export interface QuestionGrade {
  paperQuestionId: string;
  questionId: string;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  isCorrect: boolean;
  score: number;
  maxScore: number;
  explanation: string;
  subject: string;
  tags: string[];
  relatedKnowledgePointIds: string[];
}

export interface ExamGradingReport {
  paperId: string;
  score: number;
  maxScore: number;
  accuracy: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  results: QuestionGrade[];
  wrongQuestions: QuestionGrade[];
  enhancement: {
    knowledgeGraphNodeIds: string[];
    retrievedKnowledgePointIds: string[];
    confidence?: ConfidenceScore;
    ragContext?: RAGContext;
    warning?: string;
  };
}

function sameAnswer(left: string[], right: string[]) {
  return [...new Set(left)].sort().join("|") === [...new Set(right)].sort().join("|");
}

function round(value: number) {
  return Number(value.toFixed(2));
}

export function calculateRawScore(paper: ExamPaper, answers: SubmittedExamAnswer[]) {
  const answerMap = new Map(answers.map((answer) => [answer.paperQuestionId, answer.selectedOptionIds]));
  const results: QuestionGrade[] = paper.questions.map((item) => {
    const selectedOptionIds = answerMap.get(item.id) ?? [];
    const isCorrect = sameAnswer(selectedOptionIds, item.question.answer);
    return {
      paperQuestionId: item.id,
      questionId: item.sourceQuestionId,
      selectedOptionIds,
      correctOptionIds: item.question.answer,
      isCorrect,
      score: isCorrect ? item.points : 0,
      maxScore: item.points,
      explanation: item.question.explanation,
      subject: item.question.subject,
      tags: item.question.tags,
      relatedKnowledgePointIds: item.question.relatedKnowledgePointIds
    };
  });
  const score = round(results.reduce((total, result) => total + result.score, 0));
  const maxScore = round(results.reduce((total, result) => total + result.maxScore, 0));

  return { results, score, maxScore };
}

async function buildGradingEnhancement(userId: string, wrongQuestions: QuestionGrade[]) {
  if (!wrongQuestions.length) {
    return {
      knowledgeGraphNodeIds: [],
      retrievedKnowledgePointIds: []
    };
  }

  try {
    const query = wrongQuestions
      .slice(0, 12)
      .map((question) => `${question.subject}：${question.explanation}`)
      .join("\n");
    const ragContext = await buildContext(`请分析以下医学考试错题涉及的知识结构：\n${query}`, userId);
    const trust = assessTrustFromContext("医学考试错题知识结构与复习建议", ragContext);

    return {
      knowledgeGraphNodeIds: ragContext.knowledgeGraph.map((node) => node.id),
      retrievedKnowledgePointIds: ragContext.retrievedKnowledge.map((item) => item.id),
      confidence: trust.confidence,
      ragContext
    };
  } catch (error) {
    console.error("[MedForge AI] grading RAG enhancement failed:", error);
    return {
      knowledgeGraphNodeIds: [],
      retrievedKnowledgePointIds: [],
      warning: "RAG 增强暂不可用，确定性判分结果不受影响。"
    };
  }
}

export async function gradeExam(
  userId: string,
  paper: ExamPaper,
  answers: SubmittedExamAnswer[]
): Promise<ExamGradingReport> {
  const raw = calculateRawScore(paper, answers);
  const wrongQuestions = raw.results.filter((result) => !result.isCorrect);
  const unansweredCount = wrongQuestions.filter((result) => result.selectedOptionIds.length === 0).length;
  const correctCount = raw.results.length - wrongQuestions.length;

  return {
    paperId: paper.id,
    score: raw.score,
    maxScore: raw.maxScore,
    accuracy: raw.results.length ? Number((correctCount / raw.results.length).toFixed(4)) : 0,
    correctCount,
    wrongCount: wrongQuestions.length,
    unansweredCount,
    results: raw.results,
    wrongQuestions,
    enhancement: await buildGradingEnhancement(userId, wrongQuestions)
  };
}
