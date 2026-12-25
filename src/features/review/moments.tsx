import { cn } from "cn";
import { LockKeyholeIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { buttonVariants } from "@/components/ui/button";
import { ENTRY_TYPES } from "@/features/journal/entry-types";
import type { Moment } from "@/features/journal/moments";
import { getMoments } from "@/features/journal/queries";
import { isoDow, WEEKDAYS, type LocalDate } from "@/lib/dates";

function Section({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="bilan-moments" className="space-y-3">
      <h2 id="bilan-moments" className="type-section">
        Mes moments de la semaine
      </h2>
      {children}
    </section>
  );
}

/** À rendre sous `JournalLock` : fermé, rien de ceci ne part vers l'appareil. */
export async function Moments({ days }: { days: LocalDate[] }) {
  const moments = await getMoments(days);
  if (moments.length === 0) return null;
  return (
    <Section>
      <ul className="space-y-3">
        {moments.map((moment) => (
          <li key={moment.id}>
            <MomentCard moment={moment} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function MomentCard({ moment: { id, type, date, excerpt } }: { moment: Moment }) {
  const { icon: Icon, label, tint } = ENTRY_TYPES[type];
  const text = excerpt.answers.join(" · ") || excerpt.text;
  return (
    <Link
      href={`/journal/${id}`}
      className="block rounded-3xl transition-[scale] duration-200 ease-soft active:scale-98"
    >
      <BloomCard className="space-y-2">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span
            className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold", tint)}
          >
            <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />
            {label}
          </span>
          <span className="text-muted-foreground capitalize">
            {WEEKDAYS[isoDow(date) - 1]!.name}
          </span>
        </div>
        {excerpt.title && (
          <h3 className="line-clamp-2 text-lg/7 font-semibold wrap-anywhere">{excerpt.title}</h3>
        )}
        {text && <p className="line-clamp-3 font-display text-lg/7 wrap-anywhere italic">{text}</p>}
      </BloomCard>
    </Link>
  );
}

/** Ne dit pas s'il y a des pages cette semaine-là. */
export function ClosedMoments() {
  return (
    <Section>
      <BloomCard className="space-y-4">
        <p className="flex items-center gap-3 text-muted-foreground">
          <LockKeyholeIcon aria-hidden="true" strokeWidth={1.5} className="size-5 shrink-0" />
          Ton journal est fermé. Ouvre-le pour les retrouver ici.
        </p>
        <Link
          href="/journal"
          className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}
        >
          Ouvrir mon journal
        </Link>
      </BloomCard>
    </Section>
  );
}
