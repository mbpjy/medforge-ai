import { Prisma } from "@prisma/client";
import { assertDatabaseConfigured, prisma } from "@/lib/db/prisma";
import { fromPrismaQuestion, fromPrismaQuestionRecord, toPrismaQuestionDifficulty } from "@/repositories/mappers";
import type { Question, QuestionDifficulty, UserQuestionRecord } from "@/types";

export interface QuestionFilters {
  subject?: string;
  chapter?: string;
  difficulty?: QuestionDifficulty;
  keyword?: string;
}

export class QuestionRepository {
  async upsertQuestion(question: Question): Promise<Question> {
    assertDatabaseConfigured();
    const data = {
      subject: question.subject,
      chapter: question.chapter,
      difficulty: toPrismaQuestionDifficulty(question.difficulty),
      type: question.type,
      stem: question.stem,
      options: JSON.parse(JSON.stringify(question.options)) as Prisma.InputJsonValue,
      correctOptionIds: question.correctOptionIds,
      analysis: question.analysis,
      sourceProvider: question.sourceProvider,
      relatedKnowledgePointIds: question.relatedKnowledgePointIds
    };
    const saved = await prisma.question.upsert({
      where: { id: question.id },
      update: data,
      create: { id: question.id, ...data }
    });
    return fromPrismaQuestion(saved);
  }

  async listQuestions(filters: QuestionFilters = {}): Promise<Question[]> {
    assertDatabaseConfigured();

    const questions = await prisma.question.findMany({
      where: {
        subject: filters.subject,
        chapter: filters.chapter,
        difficulty: filters.difficulty ? filters.difficulty.toUpperCase() as "EASY" | "MEDIUM" | "HARD" : undefined,
        OR: filters.keyword
          ? [
              { stem: { contains: filters.keyword, mode: "insensitive" } },
              { analysis: { contains: filters.keyword, mode: "insensitive" } },
              { chapter: { contains: filters.keyword, mode: "insensitive" } }
            ]
          : undefined
      },
      orderBy: [{ subject: "asc" }, { chapter: "asc" }, { createdAt: "desc" }]
    });

    return questions.map(fromPrismaQuestion);
  }

  async getQuestionById(id: string): Promise<Question | null> {
    assertDatabaseConfigured();

    const question = await prisma.question.findUnique({ where: { id } });
    return question ? fromPrismaQuestion(question) : null;
  }

  async createRecord(input: {
    userId: string;
    questionId: string;
    selectedOptionIds: string[];
    isCorrect: boolean;
    mistakeReason?: string;
    aiAnalysis?: string;
  }): Promise<UserQuestionRecord> {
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

    return fromPrismaQuestionRecord(record);
  }

  async listRecordsByUser(userId: string): Promise<UserQuestionRecord[]> {
    assertDatabaseConfigured();

    const records = await prisma.userQuestionRecord.findMany({
      where: { userId },
      orderBy: { lastAnsweredAt: "desc" }
    });

    return records.map(fromPrismaQuestionRecord);
  }

  async countMistakesByUser(userId: string) {
    assertDatabaseConfigured();
    return prisma.userQuestionRecord.count({ where: { userId, isCorrect: false } });
  }
}

export const questionRepository = new QuestionRepository();
