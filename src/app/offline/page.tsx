import type { Metadata } from "next";

export const metadata: Metadata = { title: "Hors ligne" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-3xl">La magie est en pause ☾</h1>
      <p className="max-w-xs text-muted-foreground">
        Tu es hors ligne. Bloom reviendra dès que la connexion sera rétablie.
      </p>
    </main>
  );
}
