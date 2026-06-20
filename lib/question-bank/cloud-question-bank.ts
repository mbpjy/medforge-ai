import { fromLegacyQuestion, type Question } from "@/lib/question-bank/types";
import { examPlatformRepository } from "@/repositories/ExamPlatformRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import type { QuestionDifficulty } from "@/types";

export type CloudQuestionState = "draft" | "published" | "archived";

export interface CloudQuestion extends Question {
  cloudTags: string[];
  status: CloudQuestionState;
  createdBy?: string;
  version: number;
}

export interface CloudQuestionFilters {
  tags?: string[];
  difficulty?: QuestionDifficulty;
  subject?: string;
  status?: CloudQuestionState;
  keyword?: string;
}

function normalizeState(value?: string): CloudQuestionState {
  return value === "DRAFT" || value === "draft" ? "draft" : value === "ARCHIVED" || value === "archived" ? "archived" : "published";
}

export class CloudQuestionBank {
  async list(filters: CloudQuestionFilters = {}): Promise<CloudQuestion[]> {
    const [questions, metadata] = await Promise.all([
      questionRepository.listQuestions({
        subject: filters.subject,
        difficulty: filters.difficulty,
        keyword: filters.keyword
      }),
      examPlatformRepository.listCloudMetadata({ tags: filters.tags })
    ]);
    const metadataByQuestionId = new Map(metadata.map((item) => [item.questionId, item]));

    return questions
      .map((legacyQuestion) => {
        const question = fromLegacyQuestion(legacyQuestion);
        const cloud = metadataByQuestionId.get(question.id);
        const status = normalizeState(cloud?.status);
        return {
          ...question,
          cloudTags: Array.from(new Set([...(cloud?.tags ?? []), ...question.tags])),
          status,
          createdBy: cloud?.createdBy,
          version: cloud?.version ?? 1
        };
      })
      .filter((question) => !filters.status || question.status === filters.status)
      .filter((question) => !filters.tags?.length || filters.tags.every((tag) => question.cloudTags.includes(tag)));
  }

  async setMetadata(input: {
    questionId: string;
    tags: string[];
    createdBy: string;
    status?: CloudQuestionState;
  }) {
    return examPlatformRepository.upsertCloudMetadata({
      ...input,
      tags: Array.from(new Set(input.tags.map((tag) => tag.trim()).filter(Boolean)))
    });
  }

  async getFacets() {
    const questions = await this.list();
    return {
      subjects: Array.from(new Set(questions.map((question) => question.subject))).sort(),
      difficulties: Array.from(new Set(questions.map((question) => question.difficulty))).sort(),
      tags: Array.from(new Set(questions.flatMap((question) => question.cloudTags))).sort()
    };
  }
}

export const cloudQuestionBank = new CloudQuestionBank();
