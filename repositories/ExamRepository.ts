import { Prisma } from "@prisma/client";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import type { ExamPaper } from "@/lib/exam/paper-generator";

export interface StoredExamAnswer {
  paperQuestionId: string;
  questionId: string;
  selectedOptionIds: string[];
  isCorrect?: boolean;
  score?: number;
}

export interface StoredExamAttempt {
  id: string;
  paperId: string;
  userId: string;
  status: "in_progress" | "submitted";
  startedAt: string;
  submittedAt?: string;
  score?: number;
  maxScore?: number;
  paper: ExamPaper;
  answers: StoredExamAnswer[];
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function fromPaperRecord(record: {
  id: string;
  userId: string;
  title: string;
  durationMinutes: number;
  maxScore: number;
  questionSnapshot: Prisma.JsonValue;
  blueprint: Prisma.JsonValue;
  createdAt: Date;
}): ExamPaper {
  return {
    id: record.id,
    userId: record.userId,
    title: record.title,
    durationMinutes: record.durationMinutes,
    maxScore: record.maxScore,
    questions: record.questionSnapshot as unknown as ExamPaper["questions"],
    blueprint: record.blueprint as unknown as ExamPaper["blueprint"],
    generatedAt: record.createdAt.toISOString()
  };
}

export class ExamRepository {
  async getPaper(id: string): Promise<ExamPaper> {
    assertDatabaseConfigured();
    const paper = await prisma.examPaper.findUniqueOrThrow({ where: { id } });
    return fromPaperRecord(paper);
  }

  async savePaper(paper: ExamPaper): Promise<ExamPaper> {
    assertDatabaseConfigured();
    const saved = await prisma.examPaper.upsert({
      where: { id: paper.id },
      update: {
        title: paper.title,
        durationMinutes: paper.durationMinutes,
        totalQuestions: paper.questions.length,
        maxScore: paper.maxScore,
        questionSnapshot: toJson(paper.questions),
        blueprint: toJson(paper.blueprint)
      },
      create: {
        id: paper.id,
        userId: paper.userId,
        title: paper.title,
        durationMinutes: paper.durationMinutes,
        totalQuestions: paper.questions.length,
        maxScore: paper.maxScore,
        questionSnapshot: toJson(paper.questions),
        blueprint: toJson(paper.blueprint),
        createdAt: new Date(paper.generatedAt)
      }
    });
    return fromPaperRecord(saved);
  }

  async createAttempt(userId: string, paper: ExamPaper): Promise<StoredExamAttempt> {
    assertDatabaseConfigured();
    const savedPaper = await this.savePaper(paper);
    const attempt = await prisma.examAttempt.create({
      data: {
        id: `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        paperId: savedPaper.id,
        userId
      },
      include: { paper: true, answers: true }
    });
    return this.mapAttempt(attempt);
  }

  async submitAnswer(attemptId: string, answer: StoredExamAnswer): Promise<StoredExamAnswer> {
    assertDatabaseConfigured();
    const attempt = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    if (attempt.status === "SUBMITTED") throw new Error("考试已提交，不能继续修改答案。");

    const saved = await prisma.examAnswer.upsert({
      where: { attemptId_paperQuestionId: { attemptId, paperQuestionId: answer.paperQuestionId } },
      update: {
        selectedOptionIds: answer.selectedOptionIds,
        questionId: answer.questionId
      },
      create: {
        attemptId,
        paperQuestionId: answer.paperQuestionId,
        questionId: answer.questionId,
        selectedOptionIds: answer.selectedOptionIds
      }
    });

    return {
      paperQuestionId: saved.paperQuestionId,
      questionId: saved.questionId,
      selectedOptionIds: saved.selectedOptionIds,
      isCorrect: saved.isCorrect ?? undefined,
      score: saved.score ?? undefined
    };
  }

  async getAttempt(id: string): Promise<StoredExamAttempt> {
    assertDatabaseConfigured();
    const attempt = await prisma.examAttempt.findUniqueOrThrow({
      where: { id },
      include: { paper: true, answers: true }
    });
    return this.mapAttempt(attempt);
  }

  async completeAttempt(
    id: string,
    score: number,
    maxScore: number,
    answers: StoredExamAnswer[]
  ): Promise<StoredExamAttempt> {
    assertDatabaseConfigured();
    await prisma.$transaction([
      ...answers.map((answer) =>
        prisma.examAnswer.upsert({
          where: { attemptId_paperQuestionId: { attemptId: id, paperQuestionId: answer.paperQuestionId } },
          update: {
            questionId: answer.questionId,
            selectedOptionIds: answer.selectedOptionIds,
            isCorrect: answer.isCorrect,
            score: answer.score
          },
          create: {
            attemptId: id,
            paperQuestionId: answer.paperQuestionId,
            questionId: answer.questionId,
            selectedOptionIds: answer.selectedOptionIds,
            isCorrect: answer.isCorrect,
            score: answer.score
          }
        })
      ),
      prisma.examAttempt.update({
        where: { id },
        data: { status: "SUBMITTED", submittedAt: new Date(), score, maxScore }
      })
    ]);
    return this.getAttempt(id);
  }

  private mapAttempt(attempt: {
    id: string;
    paperId: string;
    userId: string;
    status: string;
    startedAt: Date;
    submittedAt: Date | null;
    score: number | null;
    maxScore: number | null;
    paper: Parameters<typeof fromPaperRecord>[0];
    answers: Array<{
      paperQuestionId: string;
      questionId: string;
      selectedOptionIds: string[];
      isCorrect: boolean | null;
      score: number | null;
    }>;
  }): StoredExamAttempt {
    return {
      id: attempt.id,
      paperId: attempt.paperId,
      userId: attempt.userId,
      status: attempt.status === "SUBMITTED" ? "submitted" : "in_progress",
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString(),
      score: attempt.score ?? undefined,
      maxScore: attempt.maxScore ?? undefined,
      paper: fromPaperRecord(attempt.paper),
      answers: attempt.answers.map((answer) => ({
        paperQuestionId: answer.paperQuestionId,
        questionId: answer.questionId,
        selectedOptionIds: answer.selectedOptionIds,
        isCorrect: answer.isCorrect ?? undefined,
        score: answer.score ?? undefined
      }))
    };
  }
}

export const examRepository = new ExamRepository();
