import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { buildLearningPath } from "@/lib/learning/path";
import { getUserLearningProfile } from "@/lib/learning/profile";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reportRepository } from "@/repositories/ReportRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await userRepository.getOrCreateDemoUser();
  const [stats, files, knowledgePoints, reviewTasks, learningProfile, userProfile] = await Promise.all([
    reportRepository.getDashboardStats(user.id),
    fileRepository.listByUser(user.id),
    knowledgeRepository.listByUser(user.id),
    reviewRepository.listByUser(user.id),
    getUserLearningProfile(user.id),
    userProfileRepository.getOrCreateForUser(user.id)
  ]);
  const learningPath = buildLearningPath(learningProfile, userProfile);

  return (
    <DashboardPage
      user={user}
      stats={stats}
      files={files}
      knowledgePoints={knowledgePoints}
      reviewTasks={reviewTasks}
      learningProfile={learningProfile}
      learningPath={learningPath}
    />
  );
}
