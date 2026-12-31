import Link from "next/link";
import { Suspense } from "react";
import { StarGlyph } from "@/components/bloom/icons";
import { SectionHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { formatDayMonthFr, localDaysBetween, todayLocal, type LocalDate } from "@/lib/dates";
import { skyOn, type StarPosition } from "@/lib/sky";
import { NightPanel } from "./draw-card";
import { getChapter } from "./library";
import { TURN_NEXT } from "./page-turn";

const LIST = "mt-3 grid gap-x-10 lg:grid-cols-2";
const ROW = "relative flex min-h-16 items-center gap-3.5 border-b border-border/60";

/** Dans quel signe se trouve chaque astre, en tête du chapitre Astrologie. */
export function CurrentSky() {
  return (
    <section aria-label="Le ciel du moment">
      <SectionHeader title="Le ciel du moment" />
      <NightPanel className="mt-4">
        <p className="text-sm text-muted-foreground">
          Les sept astres qu’on peut voir à l’œil nu, et le signe où ils se trouvent ce soir.
        </p>
        <Suspense fallback={<SkySkeleton />}>
          <Stars />
        </Suspense>
      </NightPanel>
    </section>
  );
}

async function Stars() {
  const { timeZone } = await getProfile();
  const today = todayLocal(timeZone);
  const stars = skyOn(today, timeZone);
  const backwards = stars.flatMap(({ name, directOn }) =>
    directOn ? `${name} jusqu’au ${formatDayMonthFr(directOn)}` : [],
  );
  return (
    <>
      <ul className={LIST}>
        {stars.map((star) => (
          <Star key={star.name} star={star} today={today} />
        ))}
      </ul>
      {backwards.length > 0 && (
        <p className="mt-4 text-sm text-pretty text-muted-foreground">
          <strong className="font-semibold text-foreground">
            Rétrograde : {backwards.join(", ")}.
          </strong>{" "}
          Vue de la Terre, la planète semble reculer, comme un train vu d’un autre train. C’est une
          illusion, et elle n’annonce rien.
        </p>
      )}
    </>
  );
}

function Star({ star: { name, sign, next, directOn }, today }: StarProps) {
  const page = getChapter("astrologie")?.pages.find(({ title }) => title === sign);
  const label = `${name} en ${sign}`;
  return (
    <li className={ROW}>
      <StarGlyph star={name} className="size-7 text-gold" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg/6 font-medium">
          {page ? (
            // Le lien couvre toute la ligne.
            <Link
              href={page.href}
              transitionTypes={TURN_NEXT}
              className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {label}
            </Link>
          ) : (
            label
          )}
        </p>
        <p className="text-sm text-muted-foreground">
          puis {next.sign} {onDay(next.date, today)}
        </p>
      </div>
      {directOn && (
        <span className="rounded-full border border-gold/60 px-2.5 py-0.5 text-xs font-medium">
          rétrograde
        </span>
      )}
    </li>
  );
}
type StarProps = { star: StarPosition; today: LocalDate };

/** « le 20 janvier », « le 13 avril 2028 » : l'année seulement quand le jour seul tromperait. */
function onDay(date: LocalDate, today: LocalDate): string {
  const days = localDaysBetween(today, date);
  if (days === 0) return "aujourd’hui";
  if (days === 1) return "demain";
  return `le ${formatDayMonthFr(date)}${days > 330 ? ` ${date.slice(0, 4)}` : ""}`;
}

/** Mêmes hauteurs que les sept lignes. */
function SkySkeleton() {
  return (
    <SkeletonGroup className={LIST}>
      {Array.from({ length: 7 }, (_, index) => (
        <div key={index} className={ROW}>
          <Skeleton className="size-7 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}
