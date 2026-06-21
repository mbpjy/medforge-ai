import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { friendlyErrors } from "@/lib/utils/errors";
import { reviewRepository } from "@/repositories/ReviewRepository";
import type { MasteryLevel, ReviewTask } from "@/types";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ tasks: [], message: "请先登录" }, { status: 401 });
    const tasks = await reviewRepository.listByUser(user.id);
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("[MedForge AI] review api failed:", error);
    return NextResponse.json({ tasks: [], message: friendlyErrors.dataLoadFailed });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { task?: ReviewTask; result?: MasteryLevel };
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "请先登录" }, { status: 401 });

    if (!body.task || !body.result) {
      return NextResponse.json({ message: "缺少复习任务或掌握度结果" }, { status: 400 });
    }
    if (body.task.userId !== user.id) return NextResponse.json({ message: "无权更新其他用户的复习任务" }, { status: 403 });

    const result = await reviewRepository.completeTask(body.task, body.result, user.id);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[MedForge AI] update review api failed:", error);
    return NextResponse.json(
      { message: friendlyErrors.dataLoadFailed, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
