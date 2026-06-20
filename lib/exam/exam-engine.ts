import {
  calculateRawScore,
  gradeExam,
  type ExamGradingReport,
  type SubmittedExamAnswer
} from "@/lib/exam/grading-engine";
import { recordExamMistakes, type ExamMistakeRecord } from "@/lib/exam/mistake-engine";
import {
  generateExamPaper,
  type ExamPaper,
  type ExamPaperConfig
} from "@/lib/exam/paper-generator";
import { examRepository, type StoredExamAttempt } from "@/repositories/ExamRepository";

export interface StartExamOptions extends Omit<ExamPaperConfig, "userId"> {
  paper?: ExamPaper;
}

export interface SubmittedExamResult {
  attempt: StoredExamAttempt;
  grading: ExamGradingReport;
  mistakes: ExamMistakeRecord[];
}

export async function startExam(userId: string, options: StartExamOptions = {}): Promise<StoredExamAttempt> {
  const paper = options.paper ?? (await generateExamPaper({ ...options, userId }));
  if (paper.userId !== userId) throw new Error("试卷与当前用户不匹配。");
  return examRepository.createAttempt(userId, paper);
}

export async function submitAnswer(
  attemptId: string,
  paperQuestionId: string,
  selectedOptionIds: string[]
) {
  const attempt = await examRepository.getAttempt(attemptId);
  if (attempt.status === "submitted") throw new Error("考试已提交，不能继续作答。");
  const paperQuestion = attempt.paper.questions.find((item) => item.id === paperQuestionId);
  if (!paperQuestion) throw new Error("试卷中不存在该题目。");

  return examRepository.submitAnswer(attemptId, {
    paperQuestionId,
    questionId: paperQuestion.sourceQuestionId,
    selectedOptionIds: Array.from(new Set(selectedOptionIds))
  });
}

export function calculateScore(paper: ExamPaper, answers: SubmittedExamAnswer[]) {
  return calculateRawScore(paper, answers);
}

export async function submitExam(attemptId: string): Promise<SubmittedExamResult> {
  const attempt = await examRepository.getAttempt(attemptId);
  if (attempt.status === "submitted") throw new Error("考试已经提交。");
  const answers = attempt.answers.map((answer) => ({
    paperQuestionId: answer.paperQuestionId,
    selectedOptionIds: answer.selectedOptionIds
  }));
  const grading = await gradeExam(attempt.userId, attempt.paper, answers);
  const mistakes = await recordExamMistakes(attempt.userId, attempt.paper, grading);
  const completedAttempt = await examRepository.completeAttempt(
    attemptId,
    grading.score,
    grading.maxScore,
    grading.results.map((result) => ({
      paperQuestionId: result.paperQuestionId,
      questionId: result.questionId,
      selectedOptionIds: result.selectedOptionIds,
      isCorrect: result.isCorrect,
      score: result.score
    }))
  );

  return {
    attempt: completedAttempt,
    grading,
    mistakes
  };
}
