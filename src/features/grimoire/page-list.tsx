import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Illustration } from "@/components/bloom/illustration";
import { CHAPTERS, TINTS } from "./chapters";
import { TURN_NEXT } from "./page-turn";
import type { FoundPage } from "./search";

/** Fiches d'un chapitre, trouvées par la recherche, marquées ou annotées. */
export function PageList({ pages, heading }: { pages: FoundPage[]; heading: "h2" | "h3" }) {
  const Heading = heading;
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {pages.map(({ href, title, summary, chapter, illustration }) => {
        const { icon: Icon, tint } = CHAPTERS[chapter];
        return (
          <li
            key={href}
            className="relative flex items-center gap-4 rounded-3xl border border-border/60 bg-card p-4 text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98"
          >
            {/* Un seul bloc : les formats d'une image compteraient sinon dans l'espacement. */}
            <span
              aria-hidden="true"
              className={cn(
                "grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl",
                TINTS[tint].soft,
              )}
            >
              {illustration ? (
                <Illustration name={illustration} sizes="56px" className="size-14 object-cover" />
              ) : (
                <Icon className="size-6" strokeWidth={1.5} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <Heading className="font-display text-lg/6 font-medium">
                {/* Le lien couvre toute la carte. */}
                <Link
                  href={href}
                  transitionTypes={TURN_NEXT}
                  className="after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                >
                  {title}
                </Link>
              </Heading>
              <p className="mt-0.5 text-sm wrap-anywhere text-muted-foreground">{summary}</p>
            </div>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-5 shrink-0 text-muted-foreground"
            />
          </li>
        );
      })}
    </ul>
  );
}
