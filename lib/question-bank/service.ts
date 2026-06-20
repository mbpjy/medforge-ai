import { mockQuestions } from "@/data/mock/questions";
import { getQuestionBankProvider, type QuestionFilters } from "@/lib/question-bank/provider";
import { fromLegacyQuestion, type Question } from "@/lib/question-bank/types";

function uniqueQuestions(questions: Question[]) {
  const seen = new Set<string>();
  return questions.filter((question) => {
    if (seen.has(question.id)) return false;
    seen.add(question.id);
    return true;
  });
}

export async function loadQuestionBank(filters: QuestionFilters = {}): Promise<Question[]> {
  let databaseQuestions: Question[] = [];

  try {
    databaseQuestions = (await getQuestionBankProvider().listQuestions(filters)).map(fromLegacyQuestion);
  } catch (error) {
    console.error("[MedForge AI] database question bank unavailable, using compatible mock fallback:", error);
  }

  const mockFallback = mockQuestions
    .filter((question) => !filters.subject || question.subject === filters.subject)
    .filter((question) => !filters.chapter || question.chapter === filters.chapter)
    .filter((question) => !filters.difficulty || question.difficulty === filters.difficulty)
    .filter((question) => {
      if (!filters.keyword) return true;
      return `${question.stem} ${question.analysis} ${question.chapter}`.includes(filters.keyword);
    })
    .map(fromLegacyQuestion);

  return uniqueQuestions([...databaseQuestions, ...mockFallback]);
}
