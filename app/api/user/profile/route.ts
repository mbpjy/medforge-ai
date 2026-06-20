import { NextResponse } from "next/server";
import { userProfileRepository } from "@/repositories/UserProfileRepository";
import { userRepository } from "@/repositories/UserRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const profile = await userProfileRepository.getOrCreateForUser(user.id);
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "用户信息读取失败。";
    console.error("[MedForge AI] user profile GET failed:", error);
    return NextResponse.json({ profile: null, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const body = await request.json();
    const profile = await userProfileRepository.update(user.id, body);
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "用户信息保存失败。";
    const status = /不能为空|格式|不支持/.test(message) ? 400 : 500;
    console.error("[MedForge AI] user profile POST failed:", error);
    return NextResponse.json({ profile: null, error: message }, { status });
  }
}
