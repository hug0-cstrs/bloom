import type { ReactNode } from "react";
import { getProfile } from "@/features/profile/queries";
import { getJournalLock } from "./lock";
import { JournalGate } from "./lock-gate";
import { LockKeeper } from "./lock-keeper";

// Chargé par chaque page : les écrans du journal fermé restent dans leurs propres fichiers.

/** Monté par chaque coquille de l'app, seulement quand le verrou est mis. */
export async function JournalLockKeeper() {
  const { journalLock } = await getProfile();
  return journalLock && <LockKeeper />;
}

/** Fermé, `children` n'est pas rendu : rien du journal ne part vers l'appareil. */
export async function JournalLock({
  closed: Closed,
  children,
}: {
  closed: (props: { email: string }) => ReactNode;
  children: ReactNode;
}) {
  const { enabled, open, email } = await getJournalLock();
  if (!enabled) return children;
  const closed = <Closed email={email} />;
  return open ? <JournalGate closed={closed}>{children}</JournalGate> : closed;
}
