import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from "node:crypto";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";

export type AuthRole = "student" | "teacher" | "admin";

export interface PublicAuthUser {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
}

export interface AuthSession {
  id: string;
  userId: string;
  token: string;
  createdAt: string;
  expiresAt: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface SessionValidationResult {
  valid: boolean;
  user?: PublicAuthUser;
  session?: AuthSession;
  reason?: string;
}

const passwordHashAlgorithm = "pbkdf2_sha256";
const passwordHashIterations = 120000;
const passwordHashBytes = 32;
const defaultSessionTtlMs = 1000 * 60 * 60 * 24 * 7;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function assertValidEmail(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("邮箱格式不正确。");
}

function assertValidPassword(password: string) {
  if (password.length < 8) throw new Error("密码长度至少需要 8 位。");
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function toPublicUser(user: { id: string; name: string; email: string; role: string }): PublicAuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "ADMIN" ? "admin" : user.role === "TEACHER" ? "teacher" : "student"
  };
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, passwordHashIterations, passwordHashBytes, "sha256").toString("hex");
  return `${passwordHashAlgorithm}$${passwordHashIterations}$${salt}$${hash}`;
}

export function verifyPassword(password: string, passwordHash: string) {
  const [algorithm, iterations, salt, storedHash] = passwordHash.split("$");
  if (algorithm !== passwordHashAlgorithm || !iterations || !salt || !storedHash) return false;
  const computed = pbkdf2Sync(password, salt, Number(iterations), passwordHashBytes, "sha256").toString("hex");
  return safeEqual(computed, storedHash);
}

export class AuthService {
  async register(input: RegisterInput): Promise<PublicAuthUser> {
    assertDatabaseConfigured();
    const email = normalizeEmail(input.email);
    const name = input.name.trim().slice(0, 80);
    assertValidEmail(email);
    assertValidPassword(input.password);
    if (!name) throw new Error("姓名不能为空。");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new Error("该邮箱已注册。");
    const user = await prisma.$transaction(async (transaction) => {
      const created = await transaction.user.create({
        data: { name, email, role: "STUDENT" }
      });
      await transaction.authCredential.create({
        data: { userId: created.id, passwordHash: hashPassword(input.password) }
      });
      return created;
    });
    return toPublicUser(user);
  }

  async login(input: LoginInput): Promise<{ user: PublicAuthUser; session: AuthSession }> {
    assertDatabaseConfigured();
    const email = normalizeEmail(input.email);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new Error("邮箱或密码错误。");
    const credential = await prisma.authCredential.findUnique({ where: { userId: user.id } });
    if (!credential || !verifyPassword(input.password, credential.passwordHash)) {
      throw new Error("邮箱或密码错误。");
    }
    return { user: toPublicUser(user), session: await this.createSession(user.id) };
  }

  async createSession(userId: string, ttlMs = defaultSessionTtlMs): Promise<AuthSession> {
    assertDatabaseConfigured();
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + ttlMs);
    const session = await prisma.authSession.create({
      data: { userId, tokenHash: tokenHash(token), expiresAt }
    });
    return {
      id: session.id,
      userId,
      token,
      createdAt: session.createdAt.toISOString(),
      expiresAt: session.expiresAt.toISOString()
    };
  }

  async validateSession(token: string): Promise<SessionValidationResult> {
    assertDatabaseConfigured();
    if (!token) return { valid: false, reason: "未登录。" };
    const stored = await prisma.authSession.findUnique({ where: { tokenHash: tokenHash(token) } });
    if (!stored) return { valid: false, reason: "Session 不存在。" };
    if (stored.expiresAt.getTime() <= Date.now()) {
      await prisma.authSession.delete({ where: { id: stored.id } });
      return { valid: false, reason: "Session 已过期。" };
    }
    const user = await prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user) return { valid: false, reason: "用户不存在。" };
    return {
      valid: true,
      user: toPublicUser(user),
      session: {
        id: stored.id,
        userId: stored.userId,
        token,
        createdAt: stored.createdAt.toISOString(),
        expiresAt: stored.expiresAt.toISOString()
      }
    };
  }

  async logout(token: string) {
    assertDatabaseConfigured();
    await prisma.authSession.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }

  requireRole(user: PublicAuthUser, allowedRoles: AuthRole[]) {
    if (!allowedRoles.includes(user.role)) throw new Error("当前用户没有权限执行该操作。");
  }
}

export const authService = new AuthService();
