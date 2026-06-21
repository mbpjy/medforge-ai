import { MistakesPage } from "@/components/mistakes/mistakes-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await getCurrentUser();
    if (!user) return <MistakesPage />;
    const [records, questions, knowledgePoints] = await Promise.all([
      questionRepository.listRecordsByUser(user.id),
      questionRepository.listQuestions(),
      knowledgeRepository.listByUser(user.id)
    ]);

    return <MistakesPage records={records} questions={questions} knowledgePoints={knowledgePoints} />;
  } catch (error) {
    console.error("[MedForge AI] mistakes page database load failed:", error);
    return <MistakesPage />;
  }
}
