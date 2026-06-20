import { EnglishPage } from "@/components/english/english-page";
import { englishRepository } from "@/repositories/EnglishRepository";
import { userRepository } from "@/repositories/UserRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await userRepository.getOrCreateDemoUser();
  const items = await englishRepository.listByUser(user.id);

  return <EnglishPage items={items} />;
}
