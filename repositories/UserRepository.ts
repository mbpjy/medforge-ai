import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaUser } from "@/repositories/mappers";
import type { User } from "@/types";

export class UserRepository {
  async getById(id: string): Promise<User | null> {
    assertDatabaseConfigured();
    const user = await prisma.user.findUnique({ where: { id } });
    return user ? fromPrismaUser(user) : null;
  }

  async countUsers() {
    assertDatabaseConfigured();
    return prisma.user.count();
  }
}

export const userRepository = new UserRepository();
