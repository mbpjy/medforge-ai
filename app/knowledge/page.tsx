import { KnowledgePage } from "@/components/knowledge/knowledge-page";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { userRepository } from "@/repositories/UserRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const [files, knowledgePoints] = await Promise.all([
      fileRepository.listByUser(user.id),
      knowledgeRepository.listByUser(user.id)
    ]);

    return <KnowledgePage initialFiles={files} initialKnowledgePoints={knowledgePoints} />;
  } catch (error) {
    console.error("[MedForge AI] knowledge page database load failed:", error);
    return <KnowledgePage />;
  }
}
