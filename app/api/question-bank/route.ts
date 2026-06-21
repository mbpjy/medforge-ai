import { NextResponse } from "next/server";
import { getQuestionBankProvider } from "@/lib/question-bank/provider";
import { getCurrentUser } from "@/lib/auth/current-user";
import { friendlyErrors } from "@/lib/utils/errors";
import type { QuestionDifficulty } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const provider = getQuestionBankProvider();
    const questions = await provider.listQuestions({
      subject: searchParams.get("subject") || undefined,
      chapter: searchParams.get("chapter") || undefined,
      difficulty: (searchParams.get("difficulty") as QuestionDifficulty | null) || undefined,
      keyword: searchParams.get("keyword") || undefined
    });

    return NextResponse.json({ questions, sourceProvider: "PostgreSQL" });
  } catch (error) {
    console.error("[MedForge AI] question bank api failed:", error);
    return NextResponse.json(
      {
        questions: [],
        sourceProvider: "PostgreSQL",
        message: friendlyErrors.questionBankUnavailable,
        error: error instanceof Error ? error.message : String(error)
      },
      { status: 200 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { questionId?: string; answer?: string[] };
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "请先登录" }, { status: 401 });
    const provider = getQuestionBankProvider();

    if (!body.questionId) {
      return NextResponse.json({ message: "缺少 questionId" }, { status: 400 });
    }

    const record = await provider.submitAnswer(body.questionId, body.answer ?? [], user.id);
    return NextResponse.json({ record });
  } catch (error) {
    console.error("[MedForge AI] submit answer api failed:", error);
    return NextResponse.json({ message: friendlyErrors.questionBankUnavailable }, { status: 500 });
  }
}
