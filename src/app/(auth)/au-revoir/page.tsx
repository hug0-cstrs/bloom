import { cn } from "cn";
import type { Metadata } from "next";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { buttonVariants } from "@/components/ui/button";
import { AuthScreen } from "@/features/auth/screen";
import { LOGIN_PATH } from "@/lib/auth/paths";

export const metadata: Metadata = { title: "Au revoir" };

/** Après la suppression du compte (D34). Page fixe : il n'y a plus rien à lire. */
export default function FarewellPage() {
  return (
    <AuthScreen illustration="bougie-eteinte" headerClassName="pt-88">
      <BloomCard className="space-y-5 p-6 text-center">
        <div className="space-y-2">
          <h1 className="type-section">Ton espace est refermé</h1>
          <p className="text-muted-foreground">
            Tout ce que tu avais confié à Bloom a été effacé. Merci d&apos;avoir fait un bout de
            chemin ensemble.
          </p>
        </div>
        <Link href={LOGIN_PATH} className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Revenir à l&apos;accueil
        </Link>
      </BloomCard>
    </AuthScreen>
  );
}
