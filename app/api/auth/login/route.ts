import { NextResponse } from "next/server";
import { authService } from "@/lib/auth/auth-service";
import { authCookieName } from "@/lib/auth/current-user";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const { user, session } = await authService.login({
      email: body.email ?? "",
      password: body.password ?? ""
    });
    const response = NextResponse.json({ user });
    response.cookies.set(authCookieName, session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(session.expiresAt),
      path: "/"
    });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "登录失败。" },
      { status: 401 }
    );
  }
}
