import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaSchool } from "@/repositories/mappers";
import type { School, UserSchoolTarget } from "@/types";

export class SchoolRepository {
  async listSchools(): Promise<School[]> {
    assertDatabaseConfigured();

    const schools = await prisma.school.findMany({
      orderBy: [{ region: "asc" }, { name: "asc" }]
    });

    return schools.map(fromPrismaSchool);
  }

  async listTargetsByUser(userId: string): Promise<UserSchoolTarget[]> {
    assertDatabaseConfigured();

    const targets = await prisma.userSchoolTarget.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" }
    });

    return targets.map((target) => ({
      id: target.id,
      userId: target.userId,
      schoolId: target.schoolId,
      targetMajor: target.targetMajor,
      priority: target.priority as UserSchoolTarget["priority"],
      note: target.note ?? ""
    }));
  }

  async countTargetsByUser(userId: string) {
    assertDatabaseConfigured();
    return prisma.userSchoolTarget.count({ where: { userId } });
  }
}

export const schoolRepository = new SchoolRepository();
