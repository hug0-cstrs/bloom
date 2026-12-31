import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BloomCard } from "@/components/bloom/card";
import { ConstellationIcon } from "@/components/bloom/icons";
import { Illustration } from "@/components/bloom/illustration";
import { Skeleton } from "@/components/ui/skeleton";
import { BirthDateSheet } from "@/features/profile/birth-date-sheet";
import { getBirthDate, getProfile } from "@/features/profile/queries";
import { todayLocal } from "@/lib/dates";
import { sunSigns } from "@/lib/sky";
import { getChapter, type GrimoirePage } from "./library";
import { TURN_NEXT } from "./page-turn";

const CARD =
  "relative flex min-h-28 items-center gap-4 rounded-3xl bg-linear-to-br from-lavender to-card p-4 shadow-soft";
const COVER =
  "after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring";
const PRESS = "transition-[scale] duration-200 ease-soft active:scale-98";

/** En tête du chapitre Astrologie : son signe, ou de quoi le trouver. */
export function MySign() {
  return (
    <section aria-label="Mon signe" className="mb-8">
      <Suspense fallback={<Skeleton className="h-28 rounded-3xl" />}>
        <Sign />
      </Suspense>
    </section>
  );
}

async function Sign() {
  const [birthDate, { timeZone }] = await Promise.all([getBirthDate(), getProfile()]);
  if (!birthDate) {
    return (
      <BirthDateSheet
        birthDate={null}
        today={todayLocal(timeZone)}
        triggerClassName={`${CARD} ${PRESS} w-full border border-border/60 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}
      >
        <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-sky text-foreground">
          <ConstellationIcon className="size-9" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg/6 font-medium">Trouver mon signe</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            Avec ta date de naissance, si tu veux bien la donner
          </span>
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </BirthDateSheet>
    );
  }
  const pages = sunSigns(birthDate, timeZone).flatMap(
    (sign) => getChapter("astrologie")?.pages.find(({ title }) => title === sign) ?? [],
  );
  if (pages.length > 1) return <TwoSigns pages={pages} />;
  return pages.map((page) => (
    <BloomCard key={page.slug} className={`${CARD} ${PRESS}`}>
      <Picture page={page} />
      <div className="min-w-0 flex-1">
        <p className="type-overline">Ton signe</p>
        <h2 className="mt-1 type-section">
          <Link href={page.href} transitionTypes={TURN_NEXT} className={COVER}>
            {page.title}
          </Link>
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{page.summary}</p>
      </div>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </BloomCard>
  ));
}

/** Le Soleil a changé de signe le jour de sa naissance : à elle de voir. */
function TwoSigns({ pages }: { pages: GrimoirePage[] }) {
  return (
    <BloomCard className="bg-linear-to-br from-lavender to-card p-4">
      <h2 className="type-section">Entre deux signes</h2>
      <p className="mt-1 text-sm text-pretty text-muted-foreground">
        Le Soleil a changé de signe le jour de ta naissance. Lis les deux, et garde celui qui te
        parle.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {pages.map((page) => (
          <div key={page.slug} className={`${PRESS} relative flex flex-col items-center gap-2`}>
            <Picture page={page} />
            <Link
              href={page.href}
              transitionTypes={TURN_NEXT}
              className={`${COVER} font-display text-lg/6 font-medium`}
            >
              {page.title}
            </Link>
          </div>
        ))}
      </div>
    </BloomCard>
  );
}

function Picture({ page: { illustration } }: { page: GrimoirePage }) {
  return (
    illustration && (
      <span className="size-20 shrink-0 overflow-hidden rounded-2xl">
        <Illustration name={illustration} sizes="80px" className="size-20 object-cover" />
      </span>
    )
  );
}
