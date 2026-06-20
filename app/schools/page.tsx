import { SchoolsPage } from "@/components/schools/schools-page";
import { schoolRepository } from "@/repositories/SchoolRepository";
import { userRepository } from "@/repositories/UserRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const targets = await schoolRepository.listTargetsByUser(user.id);

    return <SchoolsPage targets={targets} />;
  } catch (error) {
    console.error("[MedForge AI] schools page database load failed:", error);
    return <SchoolsPage />;
  }
}
