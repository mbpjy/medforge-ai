import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { userProfileRepository } from "@/repositories/UserProfileRepository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ profile: null, error: "请先登录" }, { status: 401 });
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
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ profile: null, error: "请先登录" }, { status: 401 });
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
