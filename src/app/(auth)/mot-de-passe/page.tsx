import { KeyRoundIcon } from "lucide-react";
import type { Metadata } from "next";
import { ForgotPasswordCard } from "@/features/auth/forms";
import { AuthScreen, Medallion } from "@/features/auth/screen";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen
      illustration="connexion-ciel"
      backHref="/connexion"
      headerClassName="pt-36"
      header={
        <Medallion className="size-20 bg-card [&_svg]:size-8">
          <KeyRoundIcon />
        </Medallion>
      }
    >
      <ForgotPasswordCard />
    </AuthScreen>
  );
}
