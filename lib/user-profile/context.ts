import type { UserProfileData } from "@/lib/user-profile/types";

export interface UserProfileBehavior {
  goalInstruction: string;
  levelInstruction: string;
  recommendationFocus: string;
  preferredExamDifficulty: "easy" | "medium" | "hard";
  trainingIntensityAdjustment: number;
}

export function buildUserProfileBehavior(profile: UserProfileData): UserProfileBehavior {
  const goalInstruction =
    profile.goal === "exam"
      ? "强化高频考点、题眼、易错项和应试复盘。"
      : profile.goal === "clinical"
        ? "强化病例线索、鉴别诊断、临床决策和安全边界。"
        : "平衡概念、机制、应用和复习建议。";
  const levelInstruction =
    profile.studyLevel === "beginner"
      ? "使用清晰短句，先解释基础概念，再给出机制链。"
      : profile.studyLevel === "advanced"
        ? "提供更深的机制推理、跨系统关联和证据限制。"
        : "在基础解释与机制推理之间保持适中深度。";

  return {
    goalInstruction,
    levelInstruction,
    recommendationFocus:
      profile.goal === "exam"
        ? "考试提分"
        : profile.goal === "clinical"
          ? "临床应用"
          : "综合掌握",
    preferredExamDifficulty:
      profile.studyLevel === "beginner" ? "easy" : profile.studyLevel === "advanced" ? "hard" : "medium",
    trainingIntensityAdjustment:
      (profile.studyLevel === "advanced" ? 1 : profile.studyLevel === "beginner" ? -1 : 0) +
      (profile.goal === "exam" ? 1 : 0)
  };
}

export function serializeUserProfileContext(profile: UserProfileData) {
  const behavior = buildUserProfileBehavior(profile);

  return [
    `用户资料：${JSON.stringify({
      name: profile.name,
      major: profile.major,
      goal: profile.goal,
      studyLevel: profile.studyLevel,
      targetExam: profile.targetExam
    })}`,
    `目标适配：${behavior.goalInstruction}`,
    `讲解深度：${behavior.levelInstruction}`
  ].join("\n");
}
