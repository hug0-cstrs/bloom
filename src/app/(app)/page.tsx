import { Suspense } from "react";
import { PageBackdrop, ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { SignOutSheet } from "@/features/auth/sign-out-sheet";
import { requireUser } from "@/lib/auth/session";

export default function Home() {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-safe-8">
      <PageBackdrop />
      <Suspense fallback={<HomeSkeleton />}>
        <Welcome />
      </Suspense>
    </main>
  );
}

/** Accueil provisoire, remplacé par la coquille (M0.7) puis par Aujourd'hui (M1). */
async function Welcome() {
  const { supabase, userId } = await requireUser();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;

  return (
    <>
      <ScreenHeader
        size="display"
        illustration="theme"
        title={profile?.display_name ? `Bienvenue, ${profile.display_name}` : "Bienvenue"}
        subtitle="Ton espace est ouvert. Ses premières pages arrivent bientôt."
      />
      <SignOutSheet />
    </>
  );
}

function HomeSkeleton() {
  return (
    <SkeletonGroup className="space-y-3 pt-safe-20">
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-5 w-full" />
    </SkeletonGroup>
  );
}
