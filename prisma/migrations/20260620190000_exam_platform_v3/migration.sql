CREATE TYPE "PlatformExamSessionStatus" AS ENUM ('CREATED', 'IN_PROGRESS', 'SUBMITTED', 'FINISHED');
CREATE TYPE "CloudQuestionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "PublishedExamStatus" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "PlatformExamSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "examKey" TEXT NOT NULL,
    "attemptId" TEXT,
    "mode" TEXT NOT NULL,
    "status" "PlatformExamSessionStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "PlatformExamSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CloudQuestionMetadata" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "CloudQuestionStatus" NOT NULL DEFAULT 'DRAFT',
    "createdBy" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CloudQuestionMetadata_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PublishedExam" (
    "id" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "PublishedExamStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublishedExam_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExamLeaderboardEntry" (
    "id" TEXT NOT NULL,
    "examKey" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL,
    "durationSeconds" INTEGER NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamLeaderboardEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExamAnalyticsSnapshot" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "report" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamAnalyticsSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlatformExamSession_userId_status_idx" ON "PlatformExamSession"("userId", "status");
CREATE INDEX "PlatformExamSession_paperId_idx" ON "PlatformExamSession"("paperId");
CREATE INDEX "PlatformExamSession_examKey_idx" ON "PlatformExamSession"("examKey");
CREATE INDEX "PlatformExamSession_attemptId_idx" ON "PlatformExamSession"("attemptId");
CREATE UNIQUE INDEX "CloudQuestionMetadata_questionId_key" ON "CloudQuestionMetadata"("questionId");
CREATE INDEX "CloudQuestionMetadata_status_idx" ON "CloudQuestionMetadata"("status");
CREATE INDEX "CloudQuestionMetadata_createdBy_idx" ON "CloudQuestionMetadata"("createdBy");
CREATE INDEX "PublishedExam_teacherId_idx" ON "PublishedExam"("teacherId");
CREATE INDEX "PublishedExam_status_idx" ON "PublishedExam"("status");
CREATE UNIQUE INDEX "ExamLeaderboardEntry_sessionId_key" ON "ExamLeaderboardEntry"("sessionId");
CREATE UNIQUE INDEX "ExamLeaderboardEntry_examKey_userId_key" ON "ExamLeaderboardEntry"("examKey", "userId");
CREATE INDEX "ExamLeaderboardEntry_examKey_score_accuracy_durationSeconds_idx" ON "ExamLeaderboardEntry"("examKey", "score", "accuracy", "durationSeconds");
CREATE UNIQUE INDEX "ExamAnalyticsSnapshot_sessionId_key" ON "ExamAnalyticsSnapshot"("sessionId");
CREATE INDEX "ExamAnalyticsSnapshot_userId_idx" ON "ExamAnalyticsSnapshot"("userId");
