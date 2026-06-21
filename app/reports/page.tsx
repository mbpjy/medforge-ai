import { ReportsPage } from "@/components/reports/reports-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { aiOrchestrator } from "@/core/engine/ai-orchestrator";
import { getAIServiceStatus } from "@/lib/ai/provider";
import { buildLearningPath } from "@/lib/learning/path";
import { getUserLearningProfile } from "@/lib/learning/profile";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { reportRepository } from "@/repositories/ReportRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import type { KnowledgePoint, ReviewTask } from "@/types";

export const dynamic = "force-dynamic";

function parseAISuggestions(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, 5);
}

function deterministicSuggestions(profile: Awaited<ReturnType<typeof getUserLearningProfile>>, path: ReturnType<typeof buildLearningPath>) {
  const items = [
    ...path.todayTasks,
    ...profile.riskKnowledgePoints.slice(0, 3).map((title) => `优先降低遗忘风险：${title}`),
    ...profile.weakestSubjects.slice(0, 2).map((subject) => `围绕 ${subject} 做一次知识点回查和错题复盘`)
  ];

  return Array.from(new Set(items)).slice(0, 5);
}

async function generatePersonalizedSuggestions(input: {
  userId: string;
  profile: Awaited<ReturnType<typeof getUserLearningProfile>>;
  knowledgePoints: KnowledgePoint[];
  reviewTasks: ReviewTask[];
  learningPath: ReturnType<typeof buildLearningPath>;
}) {
  const aiStatus = getAIServiceStatus();

  if (!aiStatus.hasApiKey || aiStatus.status !== "connected") {
    return deterministicSuggestions(input.profile, input.learningPath);
  }

  const response = await aiOrchestrator.run({
    task: "learning-report",
    userId: input.userId,
    input: {
      kind: "medical_case",
      content: JSON.stringify({
        instruction:
          "只基于这些真实学习数据输出 3 到 5 条下一步学习建议。每条建议必须点名具体薄弱学科、风险知识点或待复习任务，禁止通用学习鸡汤。",
        learningProfile: input.profile,
        learningPath: input.learningPath,
        knowledgePoints: input.knowledgePoints.slice(0, 20).map((item) => ({
          title: item.title,
          subject: item.subject,
          masteryLevel: item.masteryLevel,
          importance: item.importance,
          nextReviewAt: item.nextReviewAt,
          tags: item.tags
        })),
        reviewTasks: input.reviewTasks.slice(0, 20).map((task) => ({
          title: task.title,
          subject: task.subject,
          stage: task.stage,
          masteryLevel: task.masteryLevel,
          scheduledAt: task.scheduledAt,
          status: task.status
        }))
      })
    }
  });
  const suggestions = parseAISuggestions(response.response);

  return suggestions.length ? suggestions : deterministicSuggestions(input.profile, input.learningPath);
}

export default async function Page() {
  try {
    const user = await getCurrentUser();
    if (!user) return <ReportsPage />;
    const [reports, learningProfile, knowledgePoints, reviewTasks, userProfile] = await Promise.all([
      reportRepository.buildLearningReports(user.id),
      getUserLearningProfile(user.id),
      knowledgeRepository.listByUser(user.id),
      reviewRepository.listByUser(user.id),
      userProfileRepository.getOrCreateForUser(user.id)
    ]);
    const learningPath = buildLearningPath(learningProfile, userProfile);
    const aiSuggestions = await generatePersonalizedSuggestions({
      userId: user.id,
      profile: learningProfile,
      knowledgePoints,
      reviewTasks,
      learningPath
    });

    return (
      <ReportsPage
        reports={reports}
        learningProfile={learningProfile}
        learningPath={learningPath}
        aiSuggestions={aiSuggestions}
      />
    );
  } catch (error) {
    console.error("[MedForge AI] reports page database load failed:", error);
    return <ReportsPage />;
  }
}
