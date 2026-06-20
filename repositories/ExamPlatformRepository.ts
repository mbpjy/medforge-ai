import { Prisma } from "@prisma/client";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";

export type PlatformSessionStatus = "created" | "in_progress" | "submitted" | "finished";
export type PlatformExamMode = "standard" | "adaptive";

export interface PlatformExamSessionRecord {
  id: string;
  userId: string;
  paperId: string;
  examKey: string;
  attemptId?: string;
  mode: PlatformExamMode;
  status: PlatformSessionStatus;
  createdAt: string;
  startedAt?: string;
  submittedAt?: string;
  finishedAt?: string;
}

function sessionStatus(status: string): PlatformSessionStatus {
  if (status === "IN_PROGRESS") return "in_progress";
  if (status === "SUBMITTED") return "submitted";
  if (status === "FINISHED") return "finished";
  return "created";
}

function mapSession(session: {
  id: string;
  userId: string;
  paperId: string;
  examKey: string;
  attemptId: string | null;
  mode: string;
  status: string;
  createdAt: Date;
  startedAt: Date | null;
  submittedAt: Date | null;
  finishedAt: Date | null;
}): PlatformExamSessionRecord {
  return {
    id: session.id,
    userId: session.userId,
    paperId: session.paperId,
    examKey: session.examKey,
    attemptId: session.attemptId ?? undefined,
    mode: session.mode === "adaptive" ? "adaptive" : "standard",
    status: sessionStatus(session.status),
    createdAt: session.createdAt.toISOString(),
    startedAt: session.startedAt?.toISOString(),
    submittedAt: session.submittedAt?.toISOString(),
    finishedAt: session.finishedAt?.toISOString()
  };
}

export class ExamPlatformRepository {
  async createSession(input: {
    id: string;
    userId: string;
    paperId: string;
    examKey: string;
    mode: PlatformExamMode;
  }): Promise<PlatformExamSessionRecord> {
    assertDatabaseConfigured();
    return mapSession(await prisma.platformExamSession.create({ data: input }));
  }

  async getSession(id: string): Promise<PlatformExamSessionRecord> {
    assertDatabaseConfigured();
    return mapSession(await prisma.platformExamSession.findUniqueOrThrow({ where: { id } }));
  }

  async listUserSessions(userId: string): Promise<PlatformExamSessionRecord[]> {
    assertDatabaseConfigured();
    const sessions = await prisma.platformExamSession.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" }
    });
    return sessions.map(mapSession);
  }

  async transitionSession(input: {
    id: string;
    userId: string;
    from: PlatformSessionStatus[];
    to: PlatformSessionStatus;
    attemptId?: string;
  }): Promise<PlatformExamSessionRecord> {
    assertDatabaseConfigured();
    const toPrisma = (status: PlatformSessionStatus) => status.toUpperCase() as "CREATED" | "IN_PROGRESS" | "SUBMITTED" | "FINISHED";
    const now = new Date();
    const result = await prisma.platformExamSession.updateMany({
      where: {
        id: input.id,
        userId: input.userId,
        status: { in: input.from.map(toPrisma) }
      },
      data: {
        status: toPrisma(input.to),
        attemptId: input.attemptId,
        startedAt: input.to === "in_progress" && input.from.includes("created") ? now : undefined,
        submittedAt: input.to === "submitted" ? now : input.to === "in_progress" ? null : undefined,
        finishedAt: input.to === "finished" ? now : input.to === "in_progress" ? null : undefined
      }
    });
    if (result.count !== 1) throw new Error("考试 Session 状态冲突或用户无权访问。");
    return this.getSession(input.id);
  }

  async upsertCloudMetadata(input: {
    questionId: string;
    tags: string[];
    createdBy: string;
    status?: "draft" | "published" | "archived";
  }) {
    assertDatabaseConfigured();
    const status = input.status?.toUpperCase() as "DRAFT" | "PUBLISHED" | "ARCHIVED" | undefined;
    return prisma.cloudQuestionMetadata.upsert({
      where: { questionId: input.questionId },
      update: {
        tags: input.tags,
        status,
        version: { increment: 1 },
        publishedAt: status === "PUBLISHED" ? new Date() : status ? null : undefined
      },
      create: {
        questionId: input.questionId,
        tags: input.tags,
        createdBy: input.createdBy,
        status: status ?? "DRAFT",
        publishedAt: status === "PUBLISHED" ? new Date() : undefined
      }
    });
  }

  async listCloudMetadata(filters: {
    tags?: string[];
    status?: "draft" | "published" | "archived";
  } = {}) {
    assertDatabaseConfigured();
    return prisma.cloudQuestionMetadata.findMany({
      where: {
        tags: filters.tags?.length ? { hasEvery: filters.tags } : undefined,
        status: filters.status ? filters.status.toUpperCase() as "DRAFT" | "PUBLISHED" | "ARCHIVED" : undefined
      },
      orderBy: { updatedAt: "desc" }
    });
  }

  async savePublishedExam(input: {
    id: string;
    paperId: string;
    teacherId: string;
    title: string;
    publish?: boolean;
  }) {
    assertDatabaseConfigured();
    return prisma.publishedExam.upsert({
      where: { id: input.id },
      update: {
        paperId: input.paperId,
        title: input.title,
        status: input.publish ? "PUBLISHED" : "DRAFT",
        publishedAt: input.publish ? new Date() : null
      },
      create: {
        id: input.id,
        paperId: input.paperId,
        teacherId: input.teacherId,
        title: input.title,
        status: input.publish ? "PUBLISHED" : "DRAFT",
        publishedAt: input.publish ? new Date() : undefined
      }
    });
  }

  async getPublishedExam(id: string) {
    assertDatabaseConfigured();
    return prisma.publishedExam.findUniqueOrThrow({ where: { id } });
  }

  async saveAnalytics(sessionId: string, userId: string, report: unknown) {
    assertDatabaseConfigured();
    const json = JSON.parse(JSON.stringify(report)) as Prisma.InputJsonValue;
    return prisma.examAnalyticsSnapshot.upsert({
      where: { sessionId },
      update: { report: json },
      create: { sessionId, userId, report: json }
    });
  }

  async saveBestLeaderboardEntry(input: {
    examKey: string;
    sessionId: string;
    userId: string;
    score: number;
    maxScore: number;
    accuracy: number;
    durationSeconds: number;
  }) {
    assertDatabaseConfigured();
    const existing = await prisma.examLeaderboardEntry.findUnique({
      where: { examKey_userId: { examKey: input.examKey, userId: input.userId } }
    });
    const isBetter =
      !existing ||
      input.score > existing.score ||
      (input.score === existing.score && input.accuracy > existing.accuracy) ||
      (input.score === existing.score && input.accuracy === existing.accuracy && input.durationSeconds < existing.durationSeconds);
    if (!isBetter) return existing;

    return prisma.examLeaderboardEntry.upsert({
      where: { examKey_userId: { examKey: input.examKey, userId: input.userId } },
      update: {
        sessionId: input.sessionId,
        score: input.score,
        maxScore: input.maxScore,
        accuracy: input.accuracy,
        durationSeconds: input.durationSeconds,
        finishedAt: new Date()
      },
      create: input
    });
  }

  async listLeaderboard(examKey: string, limit = 100) {
    assertDatabaseConfigured();
    return prisma.examLeaderboardEntry.findMany({
      where: { examKey },
      orderBy: [{ score: "desc" }, { accuracy: "desc" }, { durationSeconds: "asc" }, { finishedAt: "asc" }],
      take: Math.max(1, Math.min(500, limit))
    });
  }
}

export const examPlatformRepository = new ExamPlatformRepository();
