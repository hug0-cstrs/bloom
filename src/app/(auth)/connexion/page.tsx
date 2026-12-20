import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { MoonIcon, SparkleIcon } from "@/components/bloom/icons";
import { SignInForm } from "@/features/auth/forms";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Connexion" };

export default function SignInPage({ searchParams }: PageProps<"/connexion">) {
  return (
    <AuthScreen
      illustration="connexion-ciel"
      headerClassName="pt-64"
      header={
        <>
          <p className="flex items-center gap-2 type-display">
            <MoonIcon className="size-7" />
            Bloom
          </p>
          <p className="mt-1 max-w-64 font-display text-balance italic">
            Ton planner, ton journal et ton grimoire enchanté.
          </p>
        </>
      }
    >
      <BloomCard className="space-y-5 p-6">
        <h1 className="flex items-center gap-2 type-section">
          Bon retour parmi nous
          <SparkleIcon className="size-5 fill-gold stroke-none" />
        </h1>
        <Suspense fallback={<SignInForm />}>
          <SignInFormWithNext searchParams={searchParams} />
        </Suspense>
      </BloomCard>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Pas encore de compte ?{" "}
        <Link
          href="/inscription"
          className="inline-block py-3 font-semibold text-foreground underline decoration-gold decoration-2 underline-offset-4"
        >
          Créer mon espace
        </Link>
      </p>
    </AuthScreen>
  );
}

async function SignInFormWithNext({ searchParams }: Pick<PageProps<"/connexion">, "searchParams">) {
  const { suite } = await searchParams;
  return <SignInForm next={typeof suite === "string" ? suite : undefined} />;
}
