export const userGoals = ["exam", "clinical", "general"] as const;
export const studyLevels = ["beginner", "intermediate", "advanced"] as const;

export type UserGoal = (typeof userGoals)[number];
export type StudyLevel = (typeof studyLevels)[number];

export interface UserProfileData {
  userId: string;
  name: string;
  avatar?: string;
  major?: string;
  goal: UserGoal;
  studyLevel: StudyLevel;
  targetExam?: string;
  updatedAt: string;
}

export interface UserProfileUpdate {
  name: string;
  avatar?: string;
  major?: string;
  goal: UserGoal;
  studyLevel: StudyLevel;
  targetExam?: string;
}
