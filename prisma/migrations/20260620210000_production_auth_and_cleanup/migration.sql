CREATE TABLE "AuthCredential" (
    "userId" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthCredential_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SchoolAdmissionProfile" (
    "schoolId" TEXT NOT NULL,
    "admissionScore" DOUBLE PRECISION,
    "ranking" INTEGER,
    "scoreYear" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolAdmissionProfile_pkey" PRIMARY KEY ("schoolId")
);

CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

DELETE FROM "ExamAnalyticsSnapshot"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "ExamLeaderboardEntry"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "PlatformExamSession"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "PublishedExam"
WHERE "teacherId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "CloudQuestionMetadata"
WHERE "createdBy" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "ExamAnswer"
WHERE "attemptId" IN (
  SELECT "id" FROM "ExamAttempt"
  WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai')
);

DELETE FROM "ExamAttempt"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "ExamPaper"
WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = 'demo@medforge.ai');

DELETE FROM "User" WHERE "email" = 'demo@medforge.ai';

DELETE FROM "Question"
WHERE "sourceProvider" ILIKE 'Mock%' OR "id" IN ('q_phys_001', 'q_path_001', 'q_pharm_001', 'q_internal_001');

DELETE FROM "School"
WHERE "id" IN ('school_pumc', 'school_fudan_med', 'school_westchina', 'school_sun_yatsen');
