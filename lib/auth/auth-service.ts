import { createHmac, randomBytes, timingSafeEqual, pbkdf2Sync } from "node:crypto";

export type AuthRole = "student" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  passwordHash: string;
  role: AuthRole;
}

export interface PublicAuthUser {
  id: string;
  email: string;
  role: AuthRole;
}

export interface AuthSession {
  id: string;
  userId: string;
  email: string;
  role: AuthRole;
  token: string;
  createdAt: string;
  expiresAt: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  role?: AuthRole;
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

export interface AuthStore {
  createUser(user: AuthUser): Promise<AuthUser>;
  findUserByEmail(email: string): Promise<AuthUser | null>;
  findUserById(id: string): Promise<AuthUser | null>;
  saveSession(session: AuthSession): Promise<AuthSession>;
  findSessionByToken(token: string): Promise<AuthSession | null>;
  deleteSession(token: string): Promise<void>;
}

const passwordHashAlgorithm = "pbkdf2_sha256";
const passwordHashIterations = 120000;
const passwordHashBytes = 32;
const defaultSessionTtlMs = 1000 * 60 * 60 * 24 * 7;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function assertValidEmail(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("邮箱格式不正确。");
  }
}

function assertValidPassword(password: string) {
  if (password.length < 8) {
    throw new Error("密码长度至少需要 8 位。");
  }
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

function getSessionSecret() {
  return process.env.AUTH_SESSION_SECRET || process.env.NEXTAUTH_SECRET || "medforge-dev-session-secret";
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, salt, passwordHashIterations, passwordHashBytes, "sha256").toString("hex");

  return `${passwordHashAlgorithm}$${passwordHashIterations}$${salt}$${hash}`;
}

export function verifyPassword(password: string, passwordHash: string) {
  const [algorithm, iterations, salt, storedHash] = passwordHash.split("$");

  if (algorithm !== passwordHashAlgorithm || !iterations || !salt || !storedHash) {
    return false;
  }

  const computedHash = pbkdf2Sync(password, salt, Number(iterations), passwordHashBytes, "sha256").toString("hex");
  return safeEqual(computedHash, storedHash);
}

function signSessionPayload(payload: string) {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("hex");
}

function createSessionToken(sessionId: string, userId: string, expiresAt: string) {
  const payload = `${sessionId}.${userId}.${new Date(expiresAt).getTime()}`;
  const signature = signSessionPayload(payload);

  return `${payload}.${signature}`;
}

function verifySessionTokenShape(token: string) {
  const parts = token.split(".");
  if (parts.length !== 4) return false;

  const payload = parts.slice(0, 3).join(".");
  const signature = parts[3];

  return safeEqual(signSessionPayload(payload), signature);
}

function toPublicUser(user: AuthUser): PublicAuthUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role
  };
}

class InMemoryAuthStore implements AuthStore {
  private readonly usersByEmail = new Map<string, AuthUser>();
  private readonly usersById = new Map<string, AuthUser>();
  private readonly sessionsByToken = new Map<string, AuthSession>();

  async createUser(user: AuthUser) {
    if (this.usersByEmail.has(user.email)) {
      throw new Error("该邮箱已注册。");
    }

    this.usersByEmail.set(user.email, user);
    this.usersById.set(user.id, user);
    return user;
  }

  async findUserByEmail(email: string) {
    return this.usersByEmail.get(normalizeEmail(email)) ?? null;
  }

  async findUserById(id: string) {
    return this.usersById.get(id) ?? null;
  }

  async saveSession(session: AuthSession) {
    this.sessionsByToken.set(session.token, session);
    return session;
  }

  async findSessionByToken(token: string) {
    return this.sessionsByToken.get(token) ?? null;
  }

  async deleteSession(token: string) {
    this.sessionsByToken.delete(token);
  }
}

export class AuthService {
  constructor(private readonly store: AuthStore = new InMemoryAuthStore()) {}

  async register(input: RegisterInput): Promise<PublicAuthUser> {
    const email = normalizeEmail(input.email);
    assertValidEmail(email);
    assertValidPassword(input.password);

    const user: AuthUser = {
      id: `auth_user_${randomBytes(12).toString("hex")}`,
      email,
      passwordHash: hashPassword(input.password),
      role: input.role ?? "student"
    };

    return toPublicUser(await this.store.createUser(user));
  }

  async login(input: LoginInput): Promise<{ user: PublicAuthUser; session: AuthSession }> {
    const email = normalizeEmail(input.email);
    const user = await this.store.findUserByEmail(email);

    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new Error("邮箱或密码错误。");
    }

    const session = await this.createSession(user);
    return { user: toPublicUser(user), session };
  }

  async createSession(user: AuthUser | PublicAuthUser, ttlMs = defaultSessionTtlMs): Promise<AuthSession> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
    const sessionId = `auth_session_${randomBytes(12).toString("hex")}`;
    const token = createSessionToken(sessionId, user.id, expiresAt);
    const session: AuthSession = {
      id: sessionId,
      userId: user.id,
      email: user.email,
      role: user.role,
      token,
      createdAt: now.toISOString(),
      expiresAt
    };

    return this.store.saveSession(session);
  }

  async validateSession(token: string): Promise<SessionValidationResult> {
    if (!token || !verifySessionTokenShape(token)) {
      return { valid: false, reason: "Session token 无效。" };
    }

    const session = await this.store.findSessionByToken(token);
    if (!session) {
      return { valid: false, reason: "Session 不存在或已过期。" };
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await this.store.deleteSession(token);
      return { valid: false, reason: "Session 已过期。" };
    }

    const user = await this.store.findUserById(session.userId);
    if (!user) {
      return { valid: false, reason: "用户不存在。" };
    }

    return {
      valid: true,
      user: toPublicUser(user),
      session
    };
  }

  async logout(token: string) {
    await this.store.deleteSession(token);
  }

  requireRole(user: PublicAuthUser, allowedRoles: AuthRole[]) {
    if (!allowedRoles.includes(user.role)) {
      throw new Error("当前用户没有权限执行该操作。");
    }
  }
}

export const authService = new AuthService();
