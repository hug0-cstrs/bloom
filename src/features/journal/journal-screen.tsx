import { cn } from "cn";
import { StarIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState, ScreenHeader } from "@/components/bloom/layout";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { CardSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS, type MoodId } from "@/features/checkins/moods";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { formatMonthFr, todayLocal, type LocalDate } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { entryDateLabel } from "./date-label";
import { ENTRY_TYPES } from "./entry-types";
import { NewEntryButton, UndoDelete, UnsentPages } from "./list-parts";
import { PAGE_SIZE, type Excerpt } from "./logic";
import { getEntries, type EntryPreview } from "./queries";

/** L'API ne rend pas plus de 1 000 lignes à la fois. */
const MAX_PAGES = Math.floor(999 / PAGE_SIZE);

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

function JournalHeader({ overline }: { overline?: ReactNode }) {
  return (
    <ScreenHeader
      illustration="theme"
      overline={overline}
      title="Mon journal"
      action={<MySpace />}
    />
  );
}

/** « Voir plus » ajoute des pages à la liste. Une valeur inconnue revient au début. */
function pageCount(value: string | string[] | undefined): number {
  const count = Number(value);
  return Number.isInteger(count) ? Math.min(Math.max(count, 1), MAX_PAGES) : 1;
}

function listPath(favorites: boolean, pages = 1): string {
  const query = new URLSearchParams();
  if (favorites) query.set("favoris", "1");
  if (pages > 1) query.set("pages", String(pages));
  return query.size > 0 ? `/journal?${query}` : "/journal";
}

export async function JournalScreen({ searchParams }: Pick<PageProps<"/journal">, "searchParams">) {
  const [params, { timeZone }, { userId }] = await Promise.all([
    searchParams,
    getProfile(),
    requireUser(),
  ]);
  const favorites = params.favoris === "1";
  const pages = pageCount(params.pages);
  const today = todayLocal(timeZone);
  const { entries, more } = await getEntries({ limit: pages * PAGE_SIZE, favorites });
  const isNew = entries.length === 0 && !favorites;

  return (
    <>
      <JournalHeader overline={formatMonthFr(today)} />
      <UndoDelete />
      <UnsentPages owner={userId} />
      {isNew ? (
        <BloomCard>
          <EmptyState
            title="Ta première page t'attend."
            description="Une pensée, un rêve, un merci : commence par quelques mots."
            illustration="inspiration-tasse"
            action={<NewEntryButton />}
          />
        </BloomCard>
      ) : (
        <>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <NewEntryButton />
            <nav aria-label="Pages affichées" className="flex gap-2">
              <FilterLink href={listPath(false)} active={!favorites}>
                Tout
              </FilterLink>
              <FilterLink href={listPath(true)} active={favorites}>
                Favoris
              </FilterLink>
            </nav>
          </div>
          {entries.length > 0 ? (
            <ul className="mt-6 grid gap-4 lg:grid-cols-2">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <EntryCard entry={entry} today={today} timeZone={timeZone} />
                </li>
              ))}
            </ul>
          ) : (
            <BloomCard className="mt-6">
              <EmptyState
                title="Pas encore de favori"
                description="Touche l'étoile d'une page pour la retrouver ici."
              />
            </BloomCard>
          )}
          {more && pages < MAX_PAGES && (
            <div className="mt-6 text-center">
              <Link
                href={listPath(favorites, pages + 1)}
                scroll={false}
                className={buttonVariants({ variant: "secondary" })}
              >
                Voir plus de pages
              </Link>
            </div>
          )}
        </>
      )}
    </>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex h-11 items-center rounded-full border border-border bg-card px-5 text-[0.9375rem] font-medium transition-colors hover:bg-muted aria-current:border-transparent aria-current:bg-primary aria-current:text-primary-foreground",
        FOCUS,
      )}
    >
      {children}
    </Link>
  );
}

function EntryCard({
  entry,
  today,
  timeZone,
}: {
  entry: EntryPreview;
  today: LocalDate;
  timeZone: string;
}) {
  const { icon: Icon, label, tint } = ENTRY_TYPES[entry.type];
  const moon = moonOn(entry.date, timeZone);

  return (
    <Link href={`/journal/${entry.id}`} className={cn("block h-full rounded-3xl", FOCUS)}>
      <BloomCard className="h-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
              tint,
            )}
          >
            <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />
            {label}
          </span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
            {entry.favorite && (
              <StarIcon role="img" aria-label="Favorite" className="size-4 fill-gold" />
            )}
            {entryDateLabel(entry, today, timeZone)}
            <MoonPhase illumination={moon.illumination} waxing={moon.waxing} className="size-4.5" />
          </span>
        </div>
        {entry.excerpt.title && (
          <h2 className="line-clamp-2 font-display text-xl/7 font-semibold wrap-anywhere">
            {entry.excerpt.title}
          </h2>
        )}
        {entry.mood && <MoodLine mood={entry.mood} />}
        <EntryExcerpt excerpt={entry.excerpt} />
      </BloomCard>
    </Link>
  );
}

function MoodLine({ mood }: { mood: MoodId }) {
  const Icon = MOOD_ICONS[mood];
  return (
    <p className="flex items-center gap-2 text-sm font-semibold">
      <Icon className="size-6" />
      {MOODS[mood].label}
    </p>
  );
}

function EntryExcerpt({ excerpt: { title, answers, text } }: { excerpt: Excerpt }) {
  if (answers.length === 0 && !text) {
    return title ? null : <p className="text-muted-foreground">Page blanche</p>;
  }
  return (
    <div className="space-y-2 font-display text-lg/7 wrap-anywhere italic">
      {answers.length > 0 && (
        <ol className="space-y-1">
          {answers.map((answer, index) => (
            <li key={index} className="flex gap-2">
              <span aria-hidden="true">{index + 1}.</span>
              <span className="line-clamp-2 min-w-0">{answer}</span>
            </li>
          ))}
        </ol>
      )}
      {text && <p className="line-clamp-3">{text}</p>}
    </div>
  );
}

export function JournalSkeleton() {
  return (
    <>
      <JournalHeader overline={<Skeleton className="h-4 w-28" />} />
      <SkeletonGroup className="grid gap-4">
        <Skeleton className="h-13 rounded-full" />
        <CardSkeleton />
        <CardSkeleton lines={3} />
      </SkeletonGroup>
    </>
  );
}
