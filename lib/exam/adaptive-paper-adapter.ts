import { buildExamPaperFromQuestions, generateExamPaper, type ExamPaper, type ExamPaperConfig } from "@/lib/exam/paper-generator";
import { generateExamQuestions } from "@/lib/exam/question-generator";
import { fromLegacyQuestion } from "@/lib/question-bank/types";

const adaptiveFocus = ["weak-points", "memory-risk", "knowledge-graph"] as const;

export async function generateAdaptiveExamPaper(config: ExamPaperConfig): Promise<ExamPaper> {
  const totalQuestions = Math.max(1, Math.min(200, Math.round(config.totalQuestions ?? 50)));
  const batches: number[] = [];
  let remaining = totalQuestions;
  while (remaining > 0) {
    batches.push(Math.min(20, remaining));
    remaining -= Math.min(20, remaining);
  }

  try {
    const generated = await Promise.all(
      batches.map((count, index) =>
        generateExamQuestions(config.userId, {
          count,
          difficulty: "adaptive",
          questionType: "mixed",
          focus: adaptiveFocus[index % adaptiveFocus.length],
          useAI: true
        })
      )
    );
    const questions = generated.flat().map(fromLegacyQuestion);
    if (questions.length) {
      return buildExamPaperFromQuestions({ ...config, totalQuestions }, questions);
    }
  } catch (error) {
    console.error("[MedForge AI] V2 adaptive paper adapter failed, using V1 paper generator:", error);
  }

  return generateExamPaper({ ...config, totalQuestions });
}
