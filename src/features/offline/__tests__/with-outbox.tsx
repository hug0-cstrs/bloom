import type { ReactNode } from "react";
import { OutboxKeeper } from "../outbox-keeper";

/** Pour les tests : `render(écran, { wrapper: WithOutbox })`. Demande un faux `useRouter`. */
export function WithOutbox({ children }: { children: ReactNode }) {
  return (
    <>
      <OutboxKeeper account="user-1" />
      {children}
    </>
  );
}
