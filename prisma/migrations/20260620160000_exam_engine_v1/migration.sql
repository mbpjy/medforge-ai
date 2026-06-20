CREATE TYPE "ExamAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED');

CREATE TABLE "ExamPaper" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL,
    "totalQuestions" INTEGER NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "questionSnapshot" JSONB NOT NULL,
    "blueprint" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamPaper_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExamAttempt" (
    "id" TEXT NOT NULL,
    "paperId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ExamAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "score" DOUBLE PRECISION,
    "maxScore" DOUBLE PRECISION,

    CONSTRAINT "ExamAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExamAnswer" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "paperQuestionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "selectedOptionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isCorrect" BOOLEAN,
    "score" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamAnswer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExamPaper_userId_idx" ON "ExamPaper"("userId");
CREATE INDEX "ExamAttempt_paperId_idx" ON "ExamAttempt"("paperId");
CREATE INDEX "ExamAttempt_userId_idx" ON "ExamAttempt"("userId");
CREATE INDEX "ExamAnswer_attemptId_idx" ON "ExamAnswer"("attemptId");
CREATE INDEX "ExamAnswer_questionId_idx" ON "ExamAnswer"("questionId");
CREATE UNIQUE INDEX "ExamAnswer_attemptId_paperQuestionId_key" ON "ExamAnswer"("attemptId", "paperQuestionId");

ALTER TABLE "ExamAttempt"
ADD CONSTRAINT "ExamAttempt_paperId_fkey"
FOREIGN KEY ("paperId") REFERENCES "ExamPaper"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExamAnswer"
ADD CONSTRAINT "ExamAnswer_attemptId_fkey"
FOREIGN KEY ("attemptId") REFERENCES "ExamAttempt"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
