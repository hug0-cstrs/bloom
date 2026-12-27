import { requireUser } from "@/lib/auth/session";
import { OutboxAccount } from "./outbox-provider";

/** À rendre sous `<Suspense>`, dans un `OutboxProvider`. */
export async function OutboxSession() {
  const { userId } = await requireUser();
  return <OutboxAccount id={userId} />;
}
