import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CardSkeleton } from "@/components/bloom/skeletons";
import { ConfirmEmailForm } from "@/features/auth/forms";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Activer mon espace" };

export default function ConfirmEmailPage({ searchParams }: PageProps<"/inscription/confirmation">) {
  return (
    <AuthScreen illustration="porte-jardin-crepuscule" headerClassName="pt-88">
      <Suspense fallback={<CardSkeleton />}>
        <ConfirmCard searchParams={searchParams} />
      </Suspense>
    </AuthScreen>
  );
}

async function ConfirmCard({
  searchParams,
}: Pick<PageProps<"/inscription/confirmation">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) redirect("/connexion");

  return (
    <BloomCard className="space-y-5 p-6 text-center">
      <div className="space-y-2">
        <h1 className="type-section">Ton espace est prêt</h1>
        <p className="text-muted-foreground">Il ne reste qu&apos;à pousser la porte.</p>
      </div>
      <ConfirmEmailForm token={token} />
    </BloomCard>
  );
}
