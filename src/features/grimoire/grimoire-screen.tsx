import { cn } from "cn";
import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Illustration } from "@/components/bloom/illustration";
import { MoonIcon } from "@/components/bloom/icons";
import { Ambience } from "@/components/bloom/ambience";
import { HEADER_FADE, SectionHeader } from "@/components/bloom/layout";
import { MySpace } from "@/features/profile/my-space";
import { TINTS, type ChapterIcon, type Tint } from "./chapters";
import { DrawTeaser } from "./daily-draw";
import { GrimoireSearch } from "./grimoire-search";
import { getChapters, toFound } from "./library";
import { MyPages } from "./my-pages";

type Card = { href: string; title: string; detail: string; icon: ChapterIcon; tint: Tint };

const MOON: Card = {
  href: "/grimoire/lune",
  title: "La lune",
  detail: "Phases et calendrier",
  icon: MoonIcon,
  tint: "lavender",
};

const JOURNAL: Card = {
  href: "/journal",
  title: "Journal spirituel",
  detail: "Mes pages",
  icon: BookOpenIcon,
  tint: "lavender",
};

/** Accueil du grimoire, prêt d'avance ; les marque-pages et les notes arrivent en dessous. */
export function GrimoireScreen() {
  const chapters = getChapters();
  const cards: Card[] = chapters.map(({ slug, title, unit, pages, icon, tint }) => ({
    href: `/grimoire/${slug}`,
    title,
    detail: `${pages.length} ${unit}${pages.length > 1 ? "s" : ""}`,
    icon,
    tint,
  }));
  return (
    <>
      <header className="relative pt-safe-6 pb-6">
        <div
          aria-hidden="true"
          data-parallax=""
          className={cn(
            // L'image s'efface juste sous « Bibliothèque nocturne », quelle que soit l'encoche.
            "absolute -inset-x-5 top-(--header-top,0px) bottom-16 -z-10 lg:-inset-x-10",
            HEADER_FADE,
          )}
        >
          <Illustration
            name="grimoire-livre"
            priority
            sizes="(min-width: 1024px) 70vw, 100vw"
            className="size-full object-cover"
          />
        </div>
        <Ambience className="-inset-x-5 top-0 bottom-16 lg:-inset-x-10" />
        <div className="flex min-h-11 justify-end">
          <MySpace />
        </div>
        {/* Le titre se pose sous le livre, là où l'image s'est fondue dans la page. */}
        <p className="mt-44 type-overline">Bibliothèque nocturne</p>
        <h1 className="mt-1 type-display">Grimoire</h1>
      </header>
      <GrimoireSearch pages={chapters.flatMap(({ pages }) => pages.map(toFound))}>
        <DrawTeaser />
        <SectionHeader title="Chapitres du grimoire" className="mt-8" />
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[MOON, ...cards, JOURNAL].map((card) => (
            <ChapterCard key={card.href} {...card} />
          ))}
        </ul>
        {/* En dernier : rien ne bouge quand ils arrivent. */}
        <Suspense>
          <MyPages />
        </Suspense>
      </GrimoireSearch>
    </>
  );
}

function ChapterCard({ href, title, detail, icon: Icon, tint }: Card) {
  return (
    <li
      className={cn(
        "relative flex min-h-36 flex-col rounded-3xl border border-l-4 border-border/60 bg-card bg-linear-to-b to-card p-4 text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98",
        // Une carte seule sur sa ligne s'étale.
        "max-lg:last:odd:col-span-2 lg:last:nth-[3n+1]:col-span-3 lg:last:nth-[3n+2]:col-span-2",
        TINTS[tint].card,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("grid size-9 place-items-center rounded-full", TINTS[tint].badge)}
      >
        <Icon className="size-5" strokeWidth={1.5} />
      </span>
      <h3 className="mt-auto pt-4 font-display text-lg/6 font-medium">
        <Link
          href={href}
          className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {title}
        </Link>
      </h3>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </li>
  );
}
