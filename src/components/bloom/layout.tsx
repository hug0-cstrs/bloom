import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";
import type { PartOfDay } from "@/lib/dates";
import { Ambience } from "./ambience";
import { Illustration, type IllustrationName } from "./illustration";

/** Fond fixe de chaque écran : dégradé du thème et grain de papier. */
export function PageBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-page">
      <div className="absolute inset-0 bg-grain" />
    </div>
  );
}

// Le bas se fond dans la page ; dès que la colonne est centrée, les côtés aussi.
export const HEADER_FADE =
  "mask-b-from-45% mask-b-to-100% min-[481px]:mask-x-from-85% min-[481px]:mask-x-to-100%";

/**
 * En-tête d'écran. Avec `illustration`, l'image monte sous la barre d'état :
 * `theme` suit le thème choisi, sinon le nom d'une aquarelle.
 * Pas de `isolate` ici : l'image doit rester derrière la carte qui suit.
 */
export function ScreenHeader({
  title,
  overline,
  subtitle,
  action,
  illustration,
  moment,
  ambient = false,
  size = "title",
}: {
  title: ReactNode;
  overline?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  illustration?: "theme" | IllustrationName;
  /** Avec `theme` : l'image change selon le moment de la journée. */
  moment?: PartOfDay;
  /** Avec `theme` : des lueurs, et une image qui glisse un peu au défilement. */
  ambient?: boolean;
  size?: "title" | "display";
}) {
  return (
    <header className="relative pt-safe-6 pb-6">
      {illustration === "theme" && (
        <div
          aria-hidden="true"
          data-moment={moment}
          data-parallax={ambient || undefined}
          className={cn(
            "absolute -inset-x-5 top-(--header-top,0px) -bottom-10 -z-10 bg-(image:--header-image) bg-cover bg-position-(--header-position) opacity-(--header-opacity)",
            HEADER_FADE,
            // Écran large : le titre, à gauche, reste sur un fond calme.
            "lg:-inset-x-10 lg:mask-l-from-35% lg:mask-l-to-85%",
          )}
        />
      )}
      {ambient && <Ambience className="-inset-x-5 top-0 -bottom-10 lg:-inset-x-10" />}
      {illustration && illustration !== "theme" && (
        <div
          aria-hidden="true"
          className={cn("absolute -inset-x-5 top-(--header-top,0px) -bottom-10 -z-10", HEADER_FADE)}
        >
          <Illustration
            name={illustration}
            priority
            sizes="100vw"
            className="size-full object-cover"
          />
        </div>
      )}
      <div className="flex min-h-11 items-center justify-between gap-4">
        <div className="type-overline">{overline}</div>
        {action}
      </div>
      <h1 className={cn("mt-4", size === "display" ? "type-display" : "type-title")}>{title}</h1>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
    </header>
  );
}

export function SectionHeader({
  title,
  overline,
  detail,
  href,
  linkLabel = "Tout voir",
  className,
}: {
  title: string;
  overline?: string;
  /** Information courte à droite, par exemple « 1/3 accomplies ». */
  detail?: ReactNode;
  href?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div>
        {overline && <p className="mb-1 type-overline">{overline}</p>}
        <h2 className="type-section">{title}</h2>
      </div>
      {detail && <p className="text-sm/7 text-muted-foreground tabular-nums">{detail}</p>}
      {href && (
        <Link
          href={href}
          aria-label={`${linkLabel} : ${title}`}
          className="relative rounded-full text-sm/7 font-semibold underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2 hover:underline"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  illustration,
  action,
  className,
}: {
  title: string;
  description?: string;
  illustration?: IllustrationName;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-5 py-6 text-center", className)}>
      {illustration && (
        <Illustration
          name={illustration}
          sizes="176px"
          className="size-44 rounded-full object-cover shadow-soft"
        />
      )}
      <div className="space-y-1">
        <h2 className="type-section">{title}</h2>
        {description && (
          <p className="mx-auto max-w-72 text-balance text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
