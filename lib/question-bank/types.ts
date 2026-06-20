import type { Question as LegacyQuestion, QuestionDifficulty, QuestionType } from "@/types";

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface Question {
  id: string;
  stem: string;
  options: QuestionOption[];
  answer: string[];
  explanation: string;
  subject: string;
  difficulty: QuestionDifficulty;
  tags: string[];
  chapter: string;
  type: QuestionType;
  relatedKnowledgePointIds: string[];
  sourceProvider: string;
}

export function fromLegacyQuestion(question: LegacyQuestion): Question {
  return {
    id: question.id,
    stem: question.stem,
    options: question.options.map((option) => ({
      id: option.id,
      label: option.label,
      text: option.content
    })),
    answer: question.correctOptionIds,
    explanation: question.analysis,
    subject: question.subject,
    difficulty: question.difficulty,
    tags: Array.from(new Set([question.chapter, ...question.relatedKnowledgePointIds])).filter(Boolean),
    chapter: question.chapter,
    type: question.type,
    relatedKnowledgePointIds: question.relatedKnowledgePointIds,
    sourceProvider: question.sourceProvider
  };
}

export function toLegacyQuestion(question: Question): LegacyQuestion {
  return {
    id: question.id,
    stem: question.stem,
    options: question.options.map((option) => ({
      id: option.id,
      label: option.label,
      content: option.text
    })),
    correctOptionIds: question.answer,
    analysis: question.explanation,
    subject: question.subject,
    difficulty: question.difficulty,
    chapter: question.chapter,
    type: question.type,
    relatedKnowledgePointIds: question.relatedKnowledgePointIds,
    sourceProvider: question.sourceProvider
  };
}
