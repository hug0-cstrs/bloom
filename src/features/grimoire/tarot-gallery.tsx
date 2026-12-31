import Link from "next/link";
import type { GrimoirePage } from "./library";
import { TURN_NEXT } from "./page-turn";
import { TarotCard } from "./tarot-card";

/** Les 22 arcanes, comme un jeu étalé sur la table. */
export function TarotGallery({ pages }: { pages: GrimoirePage[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6 lg:gap-4">
      {pages.map(({ href, title, card, illustration }) => (
        <li
          key={href}
          className="relative flex transition-[scale] duration-200 ease-soft active:scale-98"
        >
          <TarotCard
            number={card?.number}
            illustration={illustration}
            sizes="(min-width: 1024px) 150px, 30vw"
            className="w-full"
          >
            <h3 className="text-sm/5">
              {/* Le lien couvre toute la carte. */}
              <Link
                href={href}
                transitionTypes={TURN_NEXT}
                className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {title}
              </Link>
            </h3>
          </TarotCard>
        </li>
      ))}
    </ul>
  );
}
