import { EnglishPage } from "@/components/english/english-page";
import { getCurrentUser } from "@/lib/auth/current-user";
import { englishRepository } from "@/repositories/EnglishRepository";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getCurrentUser();
  const items = user ? await englishRepository.listByUser(user.id) : [];

  return <EnglishPage items={items} />;
}
