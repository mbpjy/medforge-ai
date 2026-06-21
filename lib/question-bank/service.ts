import { getQuestionBankProvider, type QuestionFilters } from "@/lib/question-bank/provider";
import { fromLegacyQuestion, type Question } from "@/lib/question-bank/types";

export async function loadQuestionBank(filters: QuestionFilters = {}): Promise<Question[]> {
  try {
    return (await getQuestionBankProvider().listQuestions(filters)).map(fromLegacyQuestion);
  } catch (error) {
    console.error("[MedForge AI] PostgreSQL question bank unavailable:", error);
    return [];
  }
}
