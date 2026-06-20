import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { studyLevels, userGoals, type StudyLevel, type UserGoal, type UserProfileData, type UserProfileUpdate } from "@/lib/user-profile/types";

function optionalText(value: unknown, maxLength: number) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().slice(0, maxLength);
  return normalized || undefined;
}

function requiredText(value: unknown, fieldName: string, maxLength: number) {
  const normalized = optionalText(value, maxLength);
  if (!normalized) throw new Error(`${fieldName}不能为空。`);
  return normalized;
}

function normalizeGoal(value: unknown): UserGoal {
  return typeof value === "string" && userGoals.includes(value as UserGoal) ? (value as UserGoal) : "exam";
}

function normalizeStudyLevel(value: unknown): StudyLevel {
  return typeof value === "string" && studyLevels.includes(value as StudyLevel) ? (value as StudyLevel) : "beginner";
}

function toProfileData(profile: {
  userId: string;
  name: string;
  avatar: string | null;
  major: string | null;
  goal: string;
  studyLevel: string;
  targetExam: string | null;
  updatedAt: Date;
}): UserProfileData {
  return {
    userId: profile.userId,
    name: profile.name,
    avatar: profile.avatar ?? undefined,
    major: profile.major ?? undefined,
    goal: normalizeGoal(profile.goal),
    studyLevel: normalizeStudyLevel(profile.studyLevel),
    targetExam: profile.targetExam ?? undefined,
    updatedAt: profile.updatedAt.toISOString()
  };
}

export function normalizeUserProfileUpdate(input: Partial<UserProfileUpdate>): UserProfileUpdate {
  return {
    name: requiredText(input.name, "姓名", 80),
    avatar: optionalText(input.avatar, 500),
    major: optionalText(input.major, 120),
    goal: normalizeGoal(input.goal),
    studyLevel: normalizeStudyLevel(input.studyLevel),
    targetExam: optionalText(input.targetExam, 120)
  };
}

export class UserProfileRepository {
  async getByUserId(userId: string): Promise<UserProfileData | null> {
    assertDatabaseConfigured();
    const profile = await prisma.userProfile.findUnique({ where: { userId } });
    return profile ? toProfileData(profile) : null;
  }

  async getOrCreateForUser(userId: string): Promise<UserProfileData> {
    assertDatabaseConfigured();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const profile = await prisma.userProfile.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        name: user.name,
        avatar: user.avatarUrl,
        goal: "exam",
        studyLevel: "beginner",
        targetExam: user.targetExam
      }
    });

    return toProfileData(profile);
  }

  async update(userId: string, input: Partial<UserProfileUpdate>): Promise<UserProfileData> {
    assertDatabaseConfigured();
    const data = normalizeUserProfileUpdate(input);
    const profile = await prisma.$transaction(async (transaction) => {
      const updatedProfile = await transaction.userProfile.upsert({
        where: { userId },
        update: data,
        create: { userId, ...data }
      });
      await transaction.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          avatarUrl: data.avatar,
          targetExam: data.targetExam
        }
      });
      return updatedProfile;
    });

    return toProfileData(profile);
  }
}

export const userProfileRepository = new UserProfileRepository();
