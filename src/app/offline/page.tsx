import type { Metadata } from "next";
import { MessageScreen } from "@/components/bloom/message-screen";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Hors ligne" };

export default function OfflinePage() {
  return (
    <MessageScreen
      title="La magie est en pause ☾"
      action={
        // Liens simples, sans JavaScript. Adresse vide : la page demandée au départ.
        <div className="flex flex-col items-center gap-3">
          <a href="" className={buttonVariants({ size: "lg" })}>
            Réessayer
          </a>
          {/* eslint-disable @next/next/no-html-link-for-pages -- `Link` attendrait le réseau. */}
          <a href="/" className={buttonVariants({ variant: "ghost" })}>
            Voir ma journée
          </a>
          <a href="/maison/courses" className={buttonVariants({ variant: "ghost" })}>
            Voir mes courses
          </a>
          {/* eslint-enable @next/next/no-html-link-for-pages */}
        </div>
      }
    >
      Tu es hors ligne. Bloom reviendra dès que la connexion sera rétablie.
    </MessageScreen>
  );
}
