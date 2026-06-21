import { cookies } from "next/headers";
import { authService, type PublicAuthUser } from "@/lib/auth/auth-service";

export const authCookieName = "medforge_session";

export async function getCurrentUser(): Promise<PublicAuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(authCookieName)?.value;
    if (!token) return null;
    const validation = await authService.validateSession(token);
    return validation.valid ? validation.user ?? null : null;
  } catch (error) {
    console.error("[MedForge AI] current user resolution failed:", error);
    return null;
  }
}

export async function requireCurrentUser(): Promise<PublicAuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("AUTH_REQUIRED");
  return user;
}
