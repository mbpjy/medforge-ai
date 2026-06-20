import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaEnglishItem, toPrismaMasteryLevel } from "@/repositories/mappers";
import type { EnglishItem, MasteryLevel } from "@/types";

export class EnglishRepository {
  async listByUser(userId: string): Promise<EnglishItem[]> {
    assertDatabaseConfigured();

    const items = await prisma.englishItem.findMany({
      where: { userId },
      orderBy: [{ nextReviewAt: "asc" }, { updatedAt: "desc" }]
    });

    return items.map(fromPrismaEnglishItem);
  }

  async updateMasteryLevel(id: string, masteryLevel: MasteryLevel): Promise<EnglishItem> {
    assertDatabaseConfigured();

    const item = await prisma.englishItem.update({
      where: { id },
      data: { masteryLevel: toPrismaMasteryLevel(masteryLevel) }
    });

    return fromPrismaEnglishItem(item);
  }

  async countByUser(userId: string) {
    assertDatabaseConfigured();
    return prisma.englishItem.count({ where: { userId } });
  }

  async countMasteredByUser(userId: string) {
    assertDatabaseConfigured();
    return prisma.englishItem.count({ where: { userId, masteryLevel: "MASTERED" } });
  }
}

export const englishRepository = new EnglishRepository();
