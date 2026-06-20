import { ReviewPage } from "@/components/review/review-page";
import { reviewRepository } from "@/repositories/ReviewRepository";
import { userRepository } from "@/repositories/UserRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  try {
    const user = await userRepository.getOrCreateDemoUser();
    const tasks = await reviewRepository.listByUser(user.id);

    return <ReviewPage initialTasks={tasks} />;
  } catch (error) {
    console.error("[MedForge AI] review page database load failed:", error);
    return <ReviewPage />;
  }
}
