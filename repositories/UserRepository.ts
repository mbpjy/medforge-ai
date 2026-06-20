import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaUser, toPrismaUserRole } from "@/repositories/mappers";
import type { User } from "@/types";

const demoUser = {
  name: "MedForge 学员",
  email: "demo@medforge.ai",
  role: "student" as const,
  avatarUrl: undefined,
  targetExam: "医学考研",
  currentStage: "V2 数据库驱动阶段"
};

export class UserRepository {
  async getOrCreateDemoUser(): Promise<User> {
    assertDatabaseConfigured();

    const user = await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        role: toPrismaUserRole(demoUser.role),
        avatarUrl: demoUser.avatarUrl,
        targetExam: demoUser.targetExam,
        currentStage: demoUser.currentStage
      },
      create: {
        name: demoUser.name,
        email: demoUser.email,
        role: toPrismaUserRole(demoUser.role),
        avatarUrl: demoUser.avatarUrl,
        targetExam: demoUser.targetExam,
        currentStage: demoUser.currentStage
      }
    });

    return fromPrismaUser(user);
  }

  async countUsers() {
    assertDatabaseConfigured();
    return prisma.user.count();
  }
}

export const userRepository = new UserRepository();
