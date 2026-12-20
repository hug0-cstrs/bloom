import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Illustration } from "@/components/bloom/illustration";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { ResendButton } from "@/features/auth/forms";
import { getPendingEmail } from "@/features/auth/pending-email";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Vérifie ton e-mail" };

export default function CheckEmailPage() {
  return (
    <AuthScreen backHref="/connexion" headerClassName="pt-safe-16">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <Illustration
          name="lettre"
          priority
          sizes="208px"
          className="h-72 w-52 rounded-2xl object-cover shadow-float"
        />
        <h1 className="type-title">Une lettre t&apos;attend</h1>
        <Suspense fallback={<PendingSkeleton />}>
          <PendingEmail />
        </Suspense>
      </div>
    </AuthScreen>
  );
}

async function PendingEmail() {
  const email = await getPendingEmail();
  if (!email) redirect("/connexion");

  return (
    <>
      <p className="max-w-xs text-muted-foreground">
        On vient d&apos;envoyer un lien de confirmation à{" "}
        <strong className="font-semibold break-words text-foreground">{email}</strong>. Ouvre-le
        pour activer ton espace.
      </p>
      <ResendButton />
      <p className="max-w-xs text-sm text-muted-foreground">
        Une erreur dans l&apos;adresse ? Demande un nouveau code à la personne qui t&apos;a invitée.
      </p>
    </>
  );
}

function PendingSkeleton() {
  return (
    <SkeletonGroup className="flex w-full flex-col items-center gap-3">
      <Skeleton className="h-4 w-64" />
      <Skeleton className="h-4 w-56" />
      <Skeleton className="mt-3 h-13 w-60" />
    </SkeletonGroup>
  );
}
