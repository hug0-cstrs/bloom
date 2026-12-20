import type { Metadata } from "next";
import { MessageScreen } from "@/components/bloom/message-screen";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Hors ligne" };

export default function OfflinePage() {
  return (
    <MessageScreen
      title="La magie est en pause ☾"
      action={
        // Lien simple, sans JavaScript : adresse vide, donc la page demandée au départ.
        <a href="" className={buttonVariants({ size: "lg" })}>
          Réessayer
        </a>
      }
    >
      Tu es hors ligne. Bloom reviendra dès que la connexion sera rétablie.
    </MessageScreen>
  );
}
