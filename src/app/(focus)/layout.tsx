import { Suspense, type ReactNode } from "react";
import { PageBackdrop } from "@/components/bloom/layout";
import { KeepCopies } from "@/components/pwa/keep-copies";
import { Toaster } from "@/components/ui/sonner";
import { JournalLockKeeper } from "@/features/journal/lock-screen";
import { OutboxProvider } from "@/features/offline/outbox-provider";
import { OutboxSession } from "@/features/offline/outbox-session";

/** Écrans plein écran, sans barre d'onglets ni menu : le lecteur de routine. */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <OutboxProvider>
      <PageBackdrop />
      <Suspense>
        <JournalLockKeeper />
      </Suspense>
      <Suspense>
        <KeepCopies />
      </Suspense>
      <Suspense>
        <OutboxSession />
      </Suspense>
      <main id="contenu" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Toaster />
    </OutboxProvider>
  );
}
