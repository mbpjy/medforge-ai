import type { ExamGradingReport, QuestionGrade } from "@/lib/exam/grading-engine";
import type { ExamPaper } from "@/lib/exam/paper-generator";
import { toLegacyQuestion } from "@/lib/question-bank/types";
import { knowledgeRepository } from "@/repositories/KnowledgeRepository";
import { questionRepository } from "@/repositories/QuestionRepository";
import { reviewRepository } from "@/repositories/ReviewRepository";

export interface ExamMistakeRecord {
  questionId: string;
  recordId: string;
  subject: string;
  errorCategory: string;
  knowledgePointIds: string[];
  reviewTaskIds: string[];
  recommendation: string;
}

function classifyError(result: QuestionGrade) {
  if (!result.selectedOptionIds.length) return "未作答或时间管理";
  if (result.relatedKnowledgePointIds.length > 1) return "关联知识点混淆";
  if (result.tags.some((tag) => /临床|病例|诊断|治疗/.test(tag))) return "临床推理错误";
  return "基础概念或机制错误";
}

export async function recordExamMistakes(
  userId: string,
  paper: ExamPaper,
  report: ExamGradingReport
): Promise<ExamMistakeRecord[]> {
  const paperQuestionMap = new Map(paper.questions.map((item) => [item.id, item]));
  const existingKnowledgePoints = await knowledgeRepository.listByUser(userId);
  const output: ExamMistakeRecord[] = [];

  for (const result of report.wrongQuestions) {
    const paperQuestion = paperQuestionMap.get(result.paperQuestionId);
    if (!paperQuestion) continue;

    const legacyQuestion = toLegacyQuestion(paperQuestion.question);
    await questionRepository.upsertQuestion(legacyQuestion);
    const errorCategory = classifyError(result);
    const record = await questionRepository.createRecord({
      userId,
      questionId: paperQuestion.sourceQuestionId,
      selectedOptionIds: result.selectedOptionIds,
      isCorrect: false,
      mistakeReason: errorCategory,
      aiAnalysis: `${result.explanation}\n复习建议：先复述定义，再重建机制链，并核对题干限定条件。`
    });
    let relatedKnowledgePoints = existingKnowledgePoints.filter(
      (point) =>
        result.relatedKnowledgePointIds.includes(point.id) ||
        point.relatedQuestionIds.includes(paperQuestion.sourceQuestionId)
    );

    if (!relatedKnowledgePoints.length) {
      relatedKnowledgePoints = await knowledgeRepository.createMany([
        {
          userId,
          title: `${paperQuestion.question.subject}错题：${paperQuestion.question.chapter}`,
          subject: paperQuestion.question.subject,
          tags: Array.from(new Set(["错题", ...paperQuestion.question.tags])).slice(0, 8),
          importance: paperQuestion.question.difficulty === "hard" ? 5 : 4,
          masteryLevel: "unknown",
          relatedQuestionIds: [paperQuestion.sourceQuestionId],
          nextReviewAt: new Date().toISOString(),
          summary: paperQuestion.question.explanation
        }
      ]);
      existingKnowledgePoints.push(...relatedKnowledgePoints);
    }

    const reviewTasks = await reviewRepository.ensureMistakeReviewTasks(relatedKnowledgePoints);
    output.push({
      questionId: paperQuestion.sourceQuestionId,
      recordId: record.id,
      subject: paperQuestion.question.subject,
      errorCategory,
      knowledgePointIds: relatedKnowledgePoints.map((point) => point.id),
      reviewTaskIds: reviewTasks.map((task) => task.id),
      recommendation:
        report.enhancement.confidence && report.enhancement.confidence.finalScore >= 0.6
          ? "结合知识图谱关联完成一次机制链复述，再进行同类题训练。"
          : "先回到教材或原始资料核对概念，再完成系统生成的复习任务。"
    });
  }

  return output;
}
