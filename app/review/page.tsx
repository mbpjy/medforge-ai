import { ReviewPage } from "@/components/review/review-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { reviewRepository } from "@/repositories/ReviewRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await getCurrentUser();
    if (!user) return <ReviewPage />;
    const tasks = await reviewRepository.listByUser(user.id);

    return <ReviewPage initialTasks={tasks} />;
  } catch (error) {
    console.error("[MedForge AI] review page database load failed:", error);
    return <ReviewPage />;
  }
}
