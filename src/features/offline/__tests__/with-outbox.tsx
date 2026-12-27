import type { ReactNode } from "react";
import { OutboxAccount, OutboxProvider } from "../outbox-provider";

/** Pour les tests : `render(écran, { wrapper: WithOutbox })`. Demande un faux `useRouter`. */
export function WithOutbox({ children }: { children: ReactNode }) {
  return (
    <OutboxProvider>
      <OutboxAccount id="user-1" />
      {children}
    </OutboxProvider>
  );
}
