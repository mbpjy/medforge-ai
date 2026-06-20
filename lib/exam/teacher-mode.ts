import { generateAdaptiveExamPaper } from "@/lib/exam/adaptive-paper-adapter";
import { generateExamPaper, type ExamPaper, type ExamPaperConfig } from "@/lib/exam/paper-generator";
import { cloudQuestionBank, type CloudQuestionState } from "@/lib/question-bank/cloud-question-bank";
import { fromLegacyQuestion, toLegacyQuestion, type Question } from "@/lib/question-bank/types";
import { examPlatformRepository } from "@/repositories/ExamPlatformRepository";
import { examRepository } from "@/repositories/ExamRepository";
import { questionRepository } from "@/repositories/QuestionRepository";

export interface TeacherActor {
  id: string;
  role: "teacher" | "admin" | "student";
}

export type TeacherQuestionInput = Omit<Question, "id" | "sourceProvider"> & {
  id?: string;
  status?: CloudQuestionState;
};

function requireTeacher(actor: TeacherActor) {
  if (actor.role !== "teacher" && actor.role !== "admin") {
    throw new Error("只有教师或管理员可以管理云题库。");
  }
}

export async function createQuestion(actor: TeacherActor, input: TeacherQuestionInput): Promise<Question> {
  requireTeacher(actor);
  if (input.id && (await questionRepository.getQuestionById(input.id))) {
    throw new Error("题目 ID 已存在，请使用 editQuestion 更新。");
  }
  const question: Question = {
    ...input,
    id: input.id ?? `teacher_question_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    sourceProvider: "MedForgeTeacherMode"
  };
  const saved = await questionRepository.upsertQuestion(toLegacyQuestion(question));
  await cloudQuestionBank.setMetadata({
    questionId: saved.id,
    tags: question.tags,
    createdBy: actor.id,
    status: input.status ?? "draft"
  });
  return fromLegacyQuestion(saved);
}

export async function editQuestion(
  actor: TeacherActor,
  questionId: string,
  patch: Partial<TeacherQuestionInput>
): Promise<Question> {
  requireTeacher(actor);
  const existing = await questionRepository.getQuestionById(questionId);
  if (!existing) throw new Error("题目不存在。");
  const current = fromLegacyQuestion(existing);
  const updated: Question = {
    ...current,
    ...patch,
    id: current.id,
    sourceProvider: current.sourceProvider,
    options: patch.options ?? current.options,
    answer: patch.answer ?? current.answer,
    tags: patch.tags ?? current.tags,
    relatedKnowledgePointIds: patch.relatedKnowledgePointIds ?? current.relatedKnowledgePointIds
  };
  const saved = await questionRepository.upsertQuestion(toLegacyQuestion(updated));
  await cloudQuestionBank.setMetadata({
    questionId,
    tags: updated.tags,
    createdBy: actor.id,
    status: patch.status
  });
  return fromLegacyQuestion(saved);
}

export async function publishExam(
  actor: TeacherActor,
  input: {
    paper?: ExamPaper;
    config?: Omit<ExamPaperConfig, "userId">;
    mode?: "standard" | "adaptive";
    publish?: boolean;
  } = {}
) {
  requireTeacher(actor);
  const config = { ...(input.config ?? {}), userId: actor.id };
  const paper = input.paper ?? (
    input.mode === "adaptive" ? await generateAdaptiveExamPaper(config) : await generateExamPaper(config)
  );
  await examRepository.savePaper(paper);
  const id = `published_exam_${paper.id}`;
  const published = await examPlatformRepository.savePublishedExam({
    id,
    paperId: paper.id,
    teacherId: actor.id,
    title: paper.title,
    publish: input.publish !== false
  });
  return { published, paper };
}
