import { NextResponse } from "next/server";
import { authCookieName } from "@/lib/auth/current-user";
import { authService } from "@/lib/auth/auth-service";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { name?: string; email?: string; password?: string };
    const user = await authService.register({
      name: body.name ?? "",
      email: body.email ?? "",
      password: body.password ?? ""
    });
    const session = await authService.createSession(user.id);
    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(authCookieName, session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      expires: new Date(session.expiresAt),
      path: "/"
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "注册失败。";
    return NextResponse.json({ error: message }, { status: /已注册/.test(message) ? 409 : 400 });
  }
}
