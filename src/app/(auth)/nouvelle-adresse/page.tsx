import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CardSkeleton } from "@/components/bloom/skeletons";
import { ConfirmEmailChangeCard } from "@/features/auth/forms";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Nouvelle adresse" };

/**
 * Arrivée d'un lien de changement d'adresse. Le jeton n'est consommé qu'au clic :
 * un antivirus qui ouvre les liens d'un e-mail ne peut pas le griller.
 */
export default function EmailChangePage({ searchParams }: PageProps<"/nouvelle-adresse">) {
  return (
    <AuthScreen illustration="porte-jardin-crepuscule" headerClassName="pt-88">
      <Suspense fallback={<CardSkeleton />}>
        <ConfirmCard searchParams={searchParams} />
      </Suspense>
    </AuthScreen>
  );
}

async function ConfirmCard({ searchParams }: Pick<PageProps<"/nouvelle-adresse">, "searchParams">) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !token) redirect("/");
  return <ConfirmEmailChangeCard token={token} />;
}
