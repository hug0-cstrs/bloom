import type { ReactNode } from "react";
import { PageBackdrop } from "./layout";

/** Écran plein d'un seul message : erreur, page introuvable, hors ligne. */
export function MessageScreen({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 pt-safe-6 pb-safe-6 text-center">
      <PageBackdrop />
      <div className="space-y-2">
        <h1 className="type-title">{title}</h1>
        <p className="mx-auto max-w-xs text-balance text-muted-foreground">{children}</p>
      </div>
      {action}
    </main>
  );
}
