import { SchoolsPage } from "@/components/schools/schools-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { schoolRepository } from "@/repositories/SchoolRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await getCurrentUser();
    const targets = user ? await schoolRepository.listTargetsByUser(user.id) : [];

    return <SchoolsPage targets={targets} />;
  } catch (error) {
    console.error("[MedForge AI] schools page database load failed:", error);
    return <SchoolsPage />;
  }
}
