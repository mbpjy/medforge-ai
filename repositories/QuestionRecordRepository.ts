import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import type { UserQuestionRecord } from "@/types";

export interface CreateQuestionRecordInput {
  userId: string;
  questionId: string;
  selectedOptionIds: string[];
  isCorrect: boolean;
  mistakeReason?: string;
  aiAnalysis?: string;
}

export class QuestionRecordRepository {
  async create(input: CreateQuestionRecordInput): Promise<UserQuestionRecord> {
    assertDatabaseConfigured();

    const record = await prisma.userQuestionRecord.create({
      data: {
        userId: input.userId,
        questionId: input.questionId,
        selectedOptionIds: input.selectedOptionIds,
        isCorrect: input.isCorrect,
        mistakeReason: input.mistakeReason,
        aiAnalysis: input.aiAnalysis
      }
    });

    return {
      id: record.id,
      userId: record.userId,
      questionId: record.questionId,
      selectedOptionIds: record.selectedOptionIds,
      isCorrect: record.isCorrect,
      mistakeReason: record.mistakeReason ?? undefined,
      aiAnalysis: record.aiAnalysis ?? undefined,
      lastAnsweredAt: record.lastAnsweredAt.toISOString()
    };
  }

  async listByUser(userId: string): Promise<UserQuestionRecord[]> {
    assertDatabaseConfigured();

    const records = await prisma.userQuestionRecord.findMany({
      where: { userId },
      orderBy: { lastAnsweredAt: "desc" }
    });

    return records.map((record) => ({
      id: record.id,
      userId: record.userId,
      questionId: record.questionId,
      selectedOptionIds: record.selectedOptionIds,
      isCorrect: record.isCorrect,
      mistakeReason: record.mistakeReason ?? undefined,
      aiAnalysis: record.aiAnalysis ?? undefined,
      lastAnsweredAt: record.lastAnsweredAt.toISOString()
    }));
  }
}

export const questionRecordRepository = new QuestionRecordRepository();
