import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "./card";
import { Illustration, type IllustrationName, type ThemeIllustrations } from "./illustration";

/** Carte illustrée d'Aujourd'hui, dont toute la surface mène à un écran. */
export function PictureCard({
  href,
  title,
  detail,
  illustration,
  themes,
  imageClassName,
}: {
  href: "/jardin" | "/bilan" | `/routines/${string}/lecture`;
  title: string;
  detail: string;
  illustration: IllustrationName;
  /** Aquarelles propres à certains thèmes. */
  themes?: ThemeIllustrations;
  /** Cadrage de l'image. */
  imageClassName?: string;
}) {
  return (
    <Link
      href={href}
      className="block rounded-3xl transition-[scale] duration-200 ease-soft active:scale-98"
    >
      <BloomCard className="p-3 lg:flex lg:items-center lg:gap-5">
        <div className="overflow-hidden rounded-2xl lg:w-2/5">
          <Illustration
            name={illustration}
            themes={themes}
            className={cn("h-36 object-cover", imageClassName)}
          />
        </div>
        <div className="flex flex-1 items-center justify-between gap-4 px-1 pt-3 pb-1 lg:p-0 lg:pr-3">
          <div className="min-w-0">
            <h2 className="type-section wrap-break-word">{title}</h2>
            <p className="text-sm wrap-break-word text-muted-foreground">{detail}</p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lavender text-foreground">
            <ChevronRightIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
          </span>
        </div>
      </BloomCard>
    </Link>
  );
}
