import {
  createExamSession,
  startExamSession,
  submitExamSession,
  submitSessionAnswer,
  type CreateExamSessionInput
} from "@/lib/exam/exam-session-engine";
import { examPlatformRepository } from "@/repositories/ExamPlatformRepository";

export class MultiUserExamManager {
  createSession(userId: string, input: Omit<CreateExamSessionInput, "userId"> = {}) {
    return createExamSession({ ...input, userId });
  }

  async getSession(userId: string, sessionId: string) {
    const session = await examPlatformRepository.getSession(sessionId);
    if (session.userId !== userId) throw new Error("无权访问其他用户的考试 Session。");
    return session;
  }

  listSessions(userId: string) {
    return examPlatformRepository.listUserSessions(userId);
  }

  startSession(userId: string, sessionId: string) {
    return startExamSession(sessionId, userId);
  }

  submitAnswer(userId: string, sessionId: string, paperQuestionId: string, selectedOptionIds: string[]) {
    return submitSessionAnswer({ sessionId, userId, paperQuestionId, selectedOptionIds });
  }

  submitSession(userId: string, sessionId: string) {
    return submitExamSession(sessionId, userId);
  }
}

export const multiUserExamManager = new MultiUserExamManager();
