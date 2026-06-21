import { QuestionBankPage } from "@/components/question-bank/question-bank-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await getCurrentUser();
    const [questions, knowledgePoints] = await Promise.all([
      questionRepository.listQuestions(),
      user ? knowledgeRepository.listByUser(user.id) : Promise.resolve([])
    ]);

    return <QuestionBankPage questions={questions} knowledgePoints={knowledgePoints} />;
  } catch (error) {
    console.error("[MedForge AI] question bank page database load failed:", error);
    return <QuestionBankPage />;
  }
}
