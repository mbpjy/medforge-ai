import type { UserLearningProfile } from "@/lib/learning/profile";
import { buildUserProfileBehavior } from "@/lib/user-profile/context";
import type { UserProfileData } from "@/lib/user-profile/types";

export interface LearningPath {
  todayTasks: string[];
  requiredReviewKnowledgePoints: string[];
  recommendedOrder: string[];
}

function unique(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

export function buildLearningPath(profile: UserLearningProfile, userProfile?: UserProfileData): LearningPath {
  const weakestSubjects = unique(profile.weakestSubjects);
  const riskKnowledgePoints = unique(profile.riskKnowledgePoints);
  const errorPatterns = unique(profile.errorPatterns);
  const requiredReviewKnowledgePoints = riskKnowledgePoints.slice(0, 5);
  const behavior = userProfile ? buildUserProfileBehavior(userProfile) : undefined;
  const profileTasks = userProfile
    ? [
        userProfile.goal === "exam"
          ? `围绕${userProfile.targetExam || "目标考试"}整理今日高频考点与易错项`
          : userProfile.goal === "clinical"
            ? "把今日核心知识点放入一个病例场景中演练"
            : "完成一次概念、机制与应用的综合复盘",
        userProfile.studyLevel === "beginner"
          ? "用基础概念和简短机制链完成一次复述"
          : userProfile.studyLevel === "advanced"
            ? "补充跨系统机制关联与证据边界"
            : "完成概念到机制的进阶复述"
      ]
    : [];
  const todayTasks = [
    ...requiredReviewKnowledgePoints.map((title) => `复习高风险知识点：${title}`),
    ...profileTasks,
    ...weakestSubjects.slice(0, 2).map((subject) => `补强最弱学科：${subject}`),
    ...errorPatterns.slice(0, 1).map((pattern) => `复盘主要错因：${pattern}`)
  ].slice(0, 6);
  const recommendedOrder = [
    ...(behavior ? [`先按${behavior.recommendationFocus}目标确定学习重点`] : []),
    ...weakestSubjects.map((subject) => `先处理薄弱学科：${subject}`),
    ...requiredReviewKnowledgePoints.map((title) => `再复习风险知识点：${title}`),
    ...profile.strongestSubjects.slice(0, 2).map((subject) => `最后用优势学科保持手感：${subject}`)
  ];

  return {
    todayTasks,
    requiredReviewKnowledgePoints,
    recommendedOrder: recommendedOrder.slice(0, 8)
  };
}
