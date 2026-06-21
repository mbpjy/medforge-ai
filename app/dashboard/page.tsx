import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildLearningPath } from "@/lib/learning/path";
import { buildUserLearningProfile, getUserLearningProfile } from "@/lib/learning/profile";
import { fileRepository } from "@/repositories/FileRepository";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reportRepository } from "@/repositories/ReportRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  const authUser = await getCurrentUser();
  if (!authUser) {
    const learningProfile = buildUserLearningProfile({ knowledgePoints: [], questionRecords: [], reviewTasks: [] });
    return (
      <DashboardPage
        user={{ id: "", name: "未登录用户", email: "", role: "student", targetExam: "", currentStage: "", createdAt: "", updatedAt: "" }}
        stats={{ userId: "", todayStudyTasks: 0, todayReviewTasks: 0, totalMistakes: 0, englishProgress: 0, targetSchoolCount: 0, examCountdownDays: 0, weekStudyHours: 0, masteryRate: 0, trend: [] }}
        files={[]}
        knowledgePoints={[]}
        reviewTasks={[]}
        learningProfile={learningProfile}
        learningPath={buildLearningPath(learningProfile)}
      />
    );
  }
  const user = await userRepository.getById(authUser.id);
  if (!user) throw new Error("当前登录用户不存在。");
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
