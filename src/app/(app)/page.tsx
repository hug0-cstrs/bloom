import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState, ScreenHeader } from "@/components/bloom/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";

/** Accueil provisoire, remplacé par Aujourd'hui (M1). */
export default function Home() {
  return (
    <>
      <ScreenHeader
        size="display"
        illustration="theme"
        overline="Aujourd'hui"
        title={
          <Suspense fallback={<Skeleton className="h-10 w-3/4" />}>
            <Greeting />
          </Suspense>
        }
        action={<MySpace />}
      />
      <BloomCard>
        <EmptyState
          title="Ton espace est ouvert"
          description="Ses premières pages arrivent bientôt."
          illustration="porte-onboarding"
        />
      </BloomCard>
    </>
  );
}

async function Greeting() {
  const { name } = await getProfile();
  return name ? `Bienvenue, ${name}` : "Bienvenue";
}
