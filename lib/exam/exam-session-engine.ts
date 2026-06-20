import { generateAdaptiveExamPaper } from "@/lib/exam/adaptive-paper-adapter";
import { saveExamAnalytics, type ExamAnalyticsReport } from "@/lib/exam/exam-analytics";
import {
  startExam as startV1Exam,
  submitAnswer as submitV1Answer,
  submitExam as submitV1Exam,
  type SubmittedExamResult
} from "@/lib/exam/exam-engine";
import { generateExamPaper, type ExamPaper, type ExamPaperConfig } from "@/lib/exam/paper-generator";
import { recordRankingResult } from "@/lib/exam/ranking-system";
import { examPlatformRepository, type PlatformExamMode, type PlatformExamSessionRecord } from "@/repositories/ExamPlatformRepository";
import { examRepository } from "@/repositories/ExamRepository";

export interface CreateExamSessionInput {
  userId: string;
  mode?: PlatformExamMode;
  paper?: ExamPaper;
  publishedExamId?: string;
  config?: Omit<ExamPaperConfig, "userId">;
}

export interface FinishedExamSession {
  session: PlatformExamSessionRecord;
  result: SubmittedExamResult;
  analytics: ExamAnalyticsReport;
}

function userPaperFromTemplate(template: ExamPaper, userId: string): ExamPaper {
  const id = `${template.id}_${userId}_${Date.now()}`;
  return {
    ...template,
    id,
    userId,
    generatedAt: new Date().toISOString(),
    questions: template.questions.map((item, index) => ({
      ...item,
      id: `${id}_item_${index + 1}`
    }))
  };
}

export async function createExamSession(input: CreateExamSessionInput): Promise<PlatformExamSessionRecord> {
  const mode = input.mode ?? "adaptive";
  let paper: ExamPaper;
  let examKey: string;

  if (input.publishedExamId) {
    const published = await examPlatformRepository.getPublishedExam(input.publishedExamId);
    if (published.status !== "PUBLISHED") throw new Error("该考试尚未发布。");
    paper = userPaperFromTemplate(await examRepository.getPaper(published.paperId), input.userId);
    examKey = published.id;
  } else if (input.paper) {
    paper = input.paper.userId === input.userId ? input.paper : userPaperFromTemplate(input.paper, input.userId);
    examKey = input.paper.id;
  } else {
    const config = { ...(input.config ?? {}), userId: input.userId };
    paper = mode === "adaptive" ? await generateAdaptiveExamPaper(config) : await generateExamPaper(config);
    examKey = paper.id;
  }

  await examRepository.savePaper(paper);
  return examPlatformRepository.createSession({
    id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    userId: input.userId,
    paperId: paper.id,
    examKey,
    mode
  });
}

export async function startExamSession(sessionId: string, userId: string) {
  const session = await examPlatformRepository.getSession(sessionId);
  if (session.userId !== userId) throw new Error("无权访问其他用户的考试 Session。");
  if (session.status !== "created") throw new Error("只有 created 状态可以开始考试。");
  const paper = await examRepository.getPaper(session.paperId);
  const attempt = await startV1Exam(userId, { paper });
  return examPlatformRepository.transitionSession({
    id: session.id,
    userId,
    from: ["created"],
    to: "in_progress",
    attemptId: attempt.id
  });
}

export async function submitSessionAnswer(input: {
  sessionId: string;
  userId: string;
  paperQuestionId: string;
  selectedOptionIds: string[];
}) {
  const session = await examPlatformRepository.getSession(input.sessionId);
  if (session.userId !== input.userId) throw new Error("无权访问其他用户的考试 Session。");
  if (session.status !== "in_progress" || !session.attemptId) throw new Error("考试不在答题状态。");
  return submitV1Answer(session.attemptId, input.paperQuestionId, input.selectedOptionIds);
}

export async function submitExamSession(sessionId: string, userId: string): Promise<FinishedExamSession> {
  const session = await examPlatformRepository.getSession(sessionId);
  if (session.userId !== userId) throw new Error("无权提交其他用户的考试 Session。");
  if (session.status !== "in_progress" || !session.attemptId) throw new Error("考试不在可提交状态。");
  const submittedSession = await examPlatformRepository.transitionSession({
    id: session.id,
    userId,
    from: ["in_progress"],
    to: "submitted"
  });

  try {
    const result = await submitV1Exam(session.attemptId);
    const analytics = await saveExamAnalytics(submittedSession, result.grading);
    await recordRankingResult(submittedSession, result.grading);
    const finished = await examPlatformRepository.transitionSession({
      id: session.id,
      userId,
      from: ["submitted"],
      to: "finished"
    });
    return { session: finished, result, analytics };
  } catch (error) {
    await examPlatformRepository.transitionSession({
      id: session.id,
      userId,
      from: ["submitted"],
      to: "in_progress"
    }).catch((rollbackError) => console.error("[MedForge AI] exam session rollback failed:", rollbackError));
    throw error;
  }
}
