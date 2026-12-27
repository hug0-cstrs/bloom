import { cn } from "cn";
import { ShieldCheckIcon, SparkleIcon } from "lucide-react";
import { BackLink } from "@/components/bloom/back-link";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import { fr } from "@/lib/typography";
import { CHAPTERS, TINTS } from "./chapters";
import type { GrimoirePage } from "./library";
import { precautionLines } from "./precautions";

const CHIPS = ["bg-lavender", "bg-sky", "bg-muted"];

export function PageScreen({ page }: { page: GrimoirePage }) {
  const { title, subtitle, chapter, illustration, correspondences, precautions, Content } = page;
  const { icon: Icon, tint, title: chapterTitle } = CHAPTERS[chapter];
  const symbols = Object.entries(correspondences);
  const lines = precautionLines(precautions);

  return (
    <article className="lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-x-10">
      <header className="pt-safe-6 text-center lg:sticky lg:top-0">
        <div className="text-left type-overline">
          <BackLink href={`/grimoire/${chapter}`}>{chapterTitle}</BackLink>
        </div>
        {illustration ? (
          <Illustration
            name={illustration}
            priority
            sizes="260px"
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
        {symbols.length > 0 && (
          <ul
            aria-label="Correspondances symboliques"
            className="mt-4 flex flex-wrap justify-center gap-2"
          >
            {symbols.map(([name, value], index) => (
              <li
                key={name}
                className={cn(
                  "rounded-full border border-foreground/15 px-3.5 py-1.5 text-sm font-medium",
                  CHIPS[index % CHIPS.length],
                )}
              >
                {fr(`${name} : ${value}`)}
              </li>
            ))}
          </ul>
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
      </div>
    </article>
  );
}
