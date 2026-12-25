import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState, ScreenHeader } from "@/components/bloom/layout";
import { CardSkeleton, SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { formatLongFr, formatMonthFr, monthDays, todayLocal } from "@/lib/dates";
import { EntryList, FOCUS } from "./entry-card";
import { ENTRY_TYPE_IDS, ENTRY_TYPES } from "./entry-types";
import { KeywordButtons } from "./keyword-buttons";
import { JournalSearch } from "./journal-search";
import { listHref, MAX_PAGES, readListView, type Filter, type ListView } from "./list-params";
import { NewEntryButton, UndoDelete, UnsentPages } from "./list-parts";
import { PAGE_SIZE } from "./logic";
import { MoodCalendar } from "./mood-calendar";
import { getEntries, getKeywords, getMonth } from "./queries";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "tout", label: "Tout" },
  { id: "favoris", label: "Favoris" },
  ...ENTRY_TYPE_IDS.map((id) => ({ id, label: ENTRY_TYPES[id].label })),
];

/** Les plus utilisés, sur une ligne qui défile. Les autres se trouvent par la recherche. */
const KEYWORDS_SHOWN = 12;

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

export async function JournalScreen({ searchParams }: Pick<PageProps<"/journal">, "searchParams">) {
  const [params, { timeZone }, { userId }] = await Promise.all([
    searchParams,
    getProfile(),
    requireUser(),
  ]);
  const today = todayLocal(timeZone);
  const view = readListView(params, today);
  // Le calendrier parle de l'humeur : ailleurs, les pages choisies passent en premier.
  const showCalendar = view.filter === "tout" || view.filter === "humeur";
  const showKeywords = view.filter === "tout" && !view.day;
  const [{ entries, more }, month, keywords] = await Promise.all([
    getEntries({ limit: view.pages * PAGE_SIZE, filter: view.filter, day: view.day }),
    showCalendar ? getMonth(monthDays(view.month)) : null,
    showKeywords ? getKeywords(KEYWORDS_SHOWN) : [],
  ]);
  const isNew = entries.length === 0 && view.filter === "tout" && !view.day;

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
          <NewEntryButton
            type={view.filter === "tout" || view.filter === "favoris" ? "note" : view.filter}
          />
          <JournalSearch>
            <nav aria-label="Pages affichées" className="mt-4">
              <ul className="-mx-5 flex scroll-px-5 scrollbar-none gap-2 overflow-x-auto px-5 py-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
                {FILTERS.map(({ id, label }) => (
                  <li key={id} className="shrink-0">
                    <FilterLink
                      href={listHref({ filter: id, month: view.month }, today)}
                      active={id === view.filter && !view.day}
                    >
                      {label}
                    </FilterLink>
                  </li>
                ))}
              </ul>
            </nav>
            {keywords.length > 0 && (
              <KeywordButtons
                keywords={keywords}
                label="Mes mots-clés"
                className="-mx-5 mt-2 scroll-px-5 scrollbar-none overflow-x-auto px-5 py-1.5 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
              />
            )}
            {month && <MoodCalendar view={view} days={month} today={today} />}
            {view.day && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <h2 className="type-section first-letter:uppercase">{formatLongFr(view.day)}</h2>
                <Link
                  href={listHref({ month: view.month }, today)}
                  scroll={false}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  Toutes les pages
                </Link>
              </div>
            )}
            {entries.length > 0 ? <EntryList entries={entries} /> : <NoEntries view={view} />}
            {more && view.pages < MAX_PAGES && (
              <div className="mt-6 text-center">
                <Link
                  href={listHref({ ...view, pages: view.pages + 1 }, today)}
                  scroll={false}
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Voir plus de pages
                </Link>
              </div>
            )}
          </JournalSearch>
        </>
      )}
    </>
  );
}

function NoEntries({ view: { filter, day } }: { view: ListView }) {
  const [title, description] = day
    ? ["Aucune page ce jour-là", "Certains jours se vivent sans s'écrire."]
    : filter === "favoris"
      ? ["Pas encore de favori", "Touche l'étoile d'une page pour la retrouver ici."]
      : ["Rien ici pour l'instant", "Ta première page de ce type se retrouvera ici."];
  return (
    <BloomCard className="mt-6">
      <EmptyState title={title!} description={description} />
    </BloomCard>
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
      scroll={false}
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
