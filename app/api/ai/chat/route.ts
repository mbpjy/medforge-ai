import { NextResponse } from "next/server";
import { aiOrchestrator } from "@/core/engine/ai-orchestrator";
import { friendlyErrors } from "@/lib/utils/errors";
import { userRepository } from "@/repositories/UserRepository";
import type { AIMessage } from "@/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { messages?: AIMessage[] };
    const messages = body.messages ?? [];
    const user = await userRepository.getOrCreateDemoUser();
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
