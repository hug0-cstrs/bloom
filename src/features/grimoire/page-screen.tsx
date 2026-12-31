import { cn } from "cn";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
  ShieldCheckIcon,
  SparkleIcon,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/bloom/back-link";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { CardSkeleton } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { fr } from "@/lib/typography";
import { BookmarkButton } from "./bookmark-button";
import { CHAPTERS, TINTS } from "./chapters";
import { getNeighbours, type GrimoirePage } from "./library";
import { pageKey } from "./marks";
import { NoteField } from "./note-field";
import { TURN_BACK, TURN_NEXT } from "./page-turn";
import { precautionLines } from "./precautions";
import { getNote, isFavorite } from "./queries";
import { TarotCard } from "./tarot-card";

const CHIPS = ["bg-lavender", "bg-sky", "bg-muted"];

export function PageScreen({ page }: { page: GrimoirePage }) {
  const { title, subtitle, chapter, illustration, card, correspondences, precautions, Content } =
    page;
  const { icon: Icon, tint, title: chapterTitle } = CHAPTERS[chapter];
  const chips =
    card?.keywords ??
    Object.entries(correspondences).map(([name, value]) => fr(`${name} : ${value}`));
  const lines = precautionLines(precautions);

  return (
    <article className="lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-x-10">
      <header className="pt-safe-6 text-center lg:sticky lg:top-0">
        <div className="flex min-h-11 items-center justify-between gap-3 text-left type-overline">
          <BackLink href={`/grimoire/${chapter}`} transitionTypes={TURN_BACK}>
            {chapterTitle}
          </BackLink>
          <Suspense>
            <Bookmark page={page} />
          </Suspense>
        </div>
        {card ? (
          // Le titre de l'écran dit déjà le nom de la carte.
          <div aria-hidden="true">
            <TarotCard
              number={card.number}
              illustration={illustration}
              priority
              sizes="210px"
              className="mx-auto mt-4 w-56"
            >
              {title}
            </TarotCard>
          </div>
        ) : illustration ? (
          <Illustration
            name={illustration}
            priority
            sizes="390px"
            className="mx-auto mt-4 h-72 w-auto rounded-3xl object-cover shadow-soft"
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "mx-auto mt-4 grid size-28 place-items-center rounded-full shadow-soft",
              TINTS[tint].badge,
            )}
          >
            <Icon className="size-12" strokeWidth={1.25} />
          </span>
        )}
        <h1 className="mt-6 type-display">{title}</h1>
        <p className="mt-1 font-display text-lg text-balance text-muted-foreground italic">
          {subtitle}
        </p>
        {chips.length > 0 && (
          <ul
            aria-label={card ? "Mots-clés" : "Repères"}
            className="mt-4 flex flex-wrap justify-center gap-2"
          >
            {chips.map((chip, index) => (
              <li
                key={chip}
                className={cn(
                  "rounded-full border border-foreground/15 px-3.5 py-1.5 text-sm font-medium",
                  CHIPS[index % CHIPS.length],
                )}
              >
                {chip}
              </li>
            ))}
          </ul>
        )}
        {page.ritual && (
          <Link
            href={`${page.href}/lecture`}
            className={cn(buttonVariants({ size: "lg" }), "mt-5 w-full")}
          >
            <PlayIcon data-icon="inline-start" />
            Commencer le rituel
          </Link>
        )}
      </header>
      <div className="lg:pt-safe-6">
        <div aria-hidden="true" className="my-7 flex items-center gap-4 text-orchid lg:hidden">
          <span className="h-px flex-1 bg-border" />
          <SparkleIcon className="size-4 fill-current" />
          <span className="h-px flex-1 bg-border" />
        </div>
        <BloomCard className="lg:mt-15">
          <Content />
        </BloomCard>
        {lines.length > 0 && (
          <BloomCard variant="sky" className="mt-4">
            <section aria-labelledby="precautions">
              <h2 id="precautions" className="flex items-center gap-2 type-section">
                <ShieldCheckIcon aria-hidden="true" className="size-5" strokeWidth={1.75} />
                En toute sécurité
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                {lines.map((line) => (
                  <li key={line}>{fr(line)}</li>
                ))}
              </ul>
            </section>
          </BloomCard>
        )}
        <Suspense fallback={<CardSkeleton className="mt-4" />}>
          <Note page={page} />
        </Suspense>
        <Leaf page={page} />
      </div>
    </article>
  );
}

/** Feuilleter le chapitre. Une seule page au début et à la fin : le livre ne boucle pas. */
function Leaf({ page }: { page: GrimoirePage }) {
  const { previous, next } = getNeighbours(page);
  const card =
    "flex min-h-20 flex-col justify-center gap-1 rounded-3xl border border-border/60 bg-card px-4 py-3 text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98";
  const label = "flex items-center gap-0.5 text-sm text-muted-foreground";
  return (
    <nav aria-label="Feuilleter le chapitre" className="mt-6 grid grid-cols-2 gap-3">
      {previous && (
        <Link href={previous.href} transitionTypes={TURN_BACK} className={card}>
          <span className={cn(label, "-ml-1")}>
            <ChevronLeftIcon aria-hidden="true" className="size-4 shrink-0" />
            Page précédente
          </span>
          <span className="font-display text-lg/6 font-medium">{previous.title}</span>
        </Link>
      )}
      {next && (
        <Link
          href={next.href}
          transitionTypes={TURN_NEXT}
          className={cn(card, "col-start-2 text-right")}
        >
          <span className={cn(label, "-mr-1 justify-end")}>
            Page suivante
            <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
          </span>
          <span className="font-display text-lg/6 font-medium">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

async function Bookmark({ page }: { page: GrimoirePage }) {
  const key = pageKey(page);
  return <BookmarkButton page={key} title={page.title} favorite={await isFavorite(key)} />;
}

async function Note({ page }: { page: GrimoirePage }) {
  const key = pageKey(page);
  const { owner, content } = await getNote(key);
  return (
    <BloomCard className="mt-4">
      <section aria-labelledby="ma-note">
        <h2 id="ma-note" className="type-section">
          Ma note
        </h2>
        <NoteField owner={owner} page={key} title={page.title} saved={content} />
      </section>
    </BloomCard>
  );
}
