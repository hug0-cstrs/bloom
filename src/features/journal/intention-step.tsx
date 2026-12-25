import { requireUser } from "@/lib/auth/session";
import type { LocalDate } from "@/lib/dates";
import { hasIntention, intentionId } from "./intention";
import { ClosedIntention, OpenIntention } from "./intention-field";
import { JournalLock } from "./lock-screen";
import { toEntryText } from "./logic";
import { getEntry } from "./queries";

type IntentionPage = { owner: string; id: string; date: LocalDate };

/** Étape « intentions » d'une routine : une page du journal, une seule par jour. */
export async function IntentionStep({ date }: { date: LocalDate }) {
  const { userId } = await requireUser();
  const page = { owner: userId, id: intentionId(userId, date), date };
  return (
    <JournalLock closed={() => <Closed {...page} />}>
      <Open {...page} />
    </JournalLock>
  );
}

async function Open(page: IntentionPage) {
  const entry = await getEntry(page.id);
  return (
    <OpenIntention
      {...page}
      saved={entry?.text ?? toEntryText("intention")}
      exists={entry !== null}
    />
  );
}

async function Closed(page: IntentionPage) {
  return <ClosedIntention {...page} exists={await hasIntention(page.id)} />;
}
