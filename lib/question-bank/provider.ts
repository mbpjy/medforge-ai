import { friendlyErrors } from "@/lib/utils/errors";
import { questionRepository } from "@/repositories/QuestionRepository";
import { userRepository } from "@/repositories/UserRepository";
import type { Question, QuestionDifficulty, UserQuestionRecord } from "@/types";

export interface QuestionFilters {
  subject?: string;
  chapter?: string;
  difficulty?: QuestionDifficulty;
  keyword?: string;
}

export interface QuestionBankProvider {
  listQuestions(filters?: QuestionFilters): Promise<Question[]>;
  getQuestionById(id: string): Promise<Question | null>;
  submitAnswer(questionId: string, answer: string[], userId?: string): Promise<UserQuestionRecord>;
  getRecommendedQuestions(knowledgePointIds: string[]): Promise<Question[]>;
}

export class DatabaseQuestionBankProvider implements QuestionBankProvider {
  async listQuestions(filters: QuestionFilters = {}): Promise<Question[]> {
    return questionRepository.listQuestions(filters);
  }

  async getQuestionById(id: string): Promise<Question | null> {
    return questionRepository.getQuestionById(id);
  }

  async submitAnswer(questionId: string, answer: string[], userId?: string): Promise<UserQuestionRecord> {
    const question = await this.getQuestionById(questionId);

    if (!question) {
      throw new Error(friendlyErrors.questionBankUnavailable);
    }

    const user = userId ? { id: userId } : await userRepository.getOrCreateDemoUser();
    const expected = [...question.correctOptionIds].sort().join(",");
    const selected = [...answer].sort().join(",");
    const isCorrect = expected === selected;

    return questionRepository.createRecord({
      userId: user.id,
      questionId,
      selectedOptionIds: answer,
      isCorrect,
      mistakeReason: isCorrect ? undefined : "知识点混淆",
      aiAnalysis: isCorrect
        ? `答案正确。解析要点：${question.analysis}`
        : `答案与标准解析不一致。解析要点：${question.analysis}`
    });
  }

  async getRecommendedQuestions(knowledgePointIds: string[]): Promise<Question[]> {
    const questions = await questionRepository.listQuestions();

    return questions.filter((question) =>
      question.relatedKnowledgePointIds.some((knowledgePointId) => knowledgePointIds.includes(knowledgePointId))
    );
  }
}

export class LanJiYinUnavailableProvider implements QuestionBankProvider {
  private unavailable(): never {
    throw new Error("蓝基因题库需要正式授权 API 后接入。当前版本只读取本项目 PostgreSQL Question 表。");
  }

  async listQuestions(): Promise<Question[]> {
    this.unavailable();
  }

  async getQuestionById(): Promise<Question | null> {
    this.unavailable();
  }

  async submitAnswer(): Promise<UserQuestionRecord> {
    this.unavailable();
  }

  async getRecommendedQuestions(): Promise<Question[]> {
    this.unavailable();
  }
}

export class ExternalQuestionBankUnavailableProvider extends LanJiYinUnavailableProvider {}

export function getQuestionBankProvider(): QuestionBankProvider {
  return new DatabaseQuestionBankProvider();
}
