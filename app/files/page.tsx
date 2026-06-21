import { FilesPage } from "@/components/files/files-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await getCurrentUser();
    if (!user) return <FilesPage />;
    const [files, knowledgePoints] = await Promise.all([
      fileRepository.listByUser(user.id),
      knowledgeRepository.listByUser(user.id)
    ]);

    return <FilesPage initialFiles={files} initialKnowledgePoints={knowledgePoints} />;
  } catch (error) {
    console.error("[MedForge AI] files page database load failed:", error);
    return <FilesPage />;
  }
}
