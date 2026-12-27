import { requireUser } from "@/lib/auth/session";
import { OutboxKeeper } from "./outbox-keeper";

/** À rendre une fois par layout, sous `<Suspense>`. */
export async function OutboxSession() {
  const { userId } = await requireUser();
  return <OutboxKeeper account={userId} />;
}
