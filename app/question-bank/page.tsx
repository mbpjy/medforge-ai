import { QuestionBankPage } from "@/components/question-bank/question-bank-page";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import { userRepository } from "@/repositories/UserRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const [questions, knowledgePoints] = await Promise.all([
      questionRepository.listQuestions(),
      knowledgeRepository.listByUser(user.id)
    ]);

    return <QuestionBankPage questions={questions} knowledgePoints={knowledgePoints} />;
  } catch (error) {
    console.error("[MedForge AI] question bank page database load failed:", error);
    return <QuestionBankPage />;
  }
}
