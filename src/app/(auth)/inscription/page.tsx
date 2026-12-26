import type { Metadata } from "next";
import { BloomCard } from "@/components/bloom/card";
import { ForgetCopies } from "@/components/pwa/copies";
import { SignUpForm } from "@/features/auth/forms";
import { AuthScreen } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Créer mon espace" };

export default function SignUpPage() {
  return (
    <AuthScreen
      illustration="porte-jardin-crepuscule"
      backHref="/connexion"
      headerClassName="pt-72"
      header={
        <>
          <h1 className="max-w-64 type-display text-balance">Bienvenue dans ton univers</h1>
          <p className="mt-1 font-display text-balance italic">
            Quelques secondes et ton espace enchanté est prêt.
          </p>
        </>
      }
    >
      <ForgetCopies />
      <BloomCard className="p-6">
        <SignUpForm />
      </BloomCard>
    </AuthScreen>
  );
}
