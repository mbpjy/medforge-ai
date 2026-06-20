import { NextResponse } from "next/server";
import { friendlyErrors } from "@/lib/utils/errors";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";
import type { MasteryLevel, ReviewTask } from "@/types";

export async function GET() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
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

    if (!body.task || !body.result) {
      return NextResponse.json({ message: "缺少复习任务或掌握度结果" }, { status: 400 });
    }

    const result = await reviewRepository.completeTask(body.task, body.result);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[MedForge AI] update review api failed:", error);
    return NextResponse.json(
      { message: friendlyErrors.dataLoadFailed, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
