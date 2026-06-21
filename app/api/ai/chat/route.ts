import { NextResponse } from "next/server";
import { aiOrchestrator } from "@/core/engine/ai-orchestrator";
import { getCurrentUser } from "@/lib/auth/current-user";
import { friendlyErrors } from "@/lib/utils/errors";
import type { AIMessage } from "@/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { messages?: AIMessage[] };
    const messages = body.messages ?? [];
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: "请先登录" }, { status: 401 });
    const result = await aiOrchestrator.run({
      task: "chat",
      userId: user.id,
      input: { messages },
      messages
    });
    const reply = result.response;

    return NextResponse.json({ message: reply, status: result.status });
  } catch (error) {
    console.error("[MedForge AI] chat api failed:", error);
    return NextResponse.json({ message: friendlyErrors.aiUnavailable }, { status: 500 });
  }
}
