"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { SparkleIcon } from "@/components/bloom/icons";
import { MonthGrid, MonthLink } from "@/components/bloom/month";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { buttonVariants } from "@/components/ui/button";
import type { LocalDate } from "@/lib/dates";
import type { ComingMoon, DatedMoon } from "./view";
import { WORDS } from "./words";

/** Une lune prête à afficher : ses textes sont écrits par le serveur. */
export type ShownMoon = DatedMoon & { label: string };

const PRINCIPAL = new Set(["new", "first-quarter", "full", "last-quarter"]);

/** La lune en grand et le mois en dessous. Toucher un jour montre sa lune, sans attendre. */
export function MoonBoard({
  tonight,
  asked,
  title,
  days,
  previous,
  next,
  coming,
  children,
}: {
  tonight: ShownMoon;
  /** Jour demandé par l'adresse. */
  asked: LocalDate | null;
  title: string;
  days: ShownMoon[];
  previous?: string;
  next?: string;
  coming: (Pick<ComingMoon, "phase" | "name" | "date" | "when"> & {
    href: string;
    label: string;
  })[];
  /** Sous le calendrier. */
  children: ReactNode;
}) {
  const [picked, setPicked] = useState<LocalDate | null>(null);
  const moon =
    days.find(({ date }) => date === picked) ?? days.find(({ date }) => date === asked) ?? tonight;
  const isTonight = moon.date === tonight.date;
  const isElsewhere = !isTonight || !days.some(({ date }) => date === tonight.date);

  return (
    <div className="lg:grid lg:grid-cols-[2fr_3fr] lg:items-start lg:gap-x-10">
      <section aria-label="La lune choisie" className="text-center lg:sticky lg:top-6">
        <div aria-hidden="true" className="relative mx-auto mt-2 w-fit">
          <span className="absolute -inset-6 rounded-full bg-gold/30 blur-2xl" />
          <SparkleIcon className="absolute -top-1 -right-14 size-4 fill-gold text-gold" />
          <SparkleIcon className="absolute top-20 -left-16 size-5 [fill:var(--moon)] [stroke:var(--moon)]" />
          <SparkleIcon className="absolute -right-10 -bottom-2 size-3 [fill:var(--moon)] [stroke:var(--moon)]" />
          {/* Un autre jour, une autre lune : la lumière glisse à nouveau. */}
          <MoonPhase
            key={moon.date}
            illumination={moon.illumination}
            waxing={moon.waxing}
            className="relative size-36 lg:size-48"
          />
        </div>
        <div aria-live="polite" aria-atomic="true">
          <p className="mt-6 type-overline first-letter:uppercase">
            {isTonight ? "Ce soir" : moon.label}
          </p>
          <h1 className="mt-1 type-display text-balance">{moon.name}</h1>
          <p className="mt-1 font-semibold">
            En {moon.sign} · éclairée à {Math.round(moon.illumination * 100)}&nbsp;%
          </p>
          <p className="mx-auto mt-1 min-h-12 max-w-72 text-balance text-muted-foreground">
            {WORDS[moon.phase]}
          </p>
        </div>
      </section>

      <div>
        <BloomCard className="mt-4 px-4 lg:mt-0">
          <div className="flex items-center gap-1">
            <h2 className="min-w-0 flex-1 pl-1 type-section text-balance">{title}</h2>
            <MonthLink href={previous} previous />
            <MonthLink href={next} />
          </div>
          <MonthGrid days={days}>
            {(day) => (
              <DayButton
                day={day}
                selected={day.date === moon.date}
                isToday={day.date === tonight.date}
                onSelect={() => setPicked(day.date)}
              />
            )}
          </MonthGrid>
          {/* Près du doigt : sur téléphone, la grande lune peut être sortie de l'écran. */}
          <div className="mt-2 flex min-h-11 items-center justify-between gap-3 pl-1 text-sm">
            <p className="min-w-0 text-muted-foreground">
              {isTonight ? (
                "Touche un jour pour voir sa lune."
              ) : (
                <>
                  <span className="block font-semibold text-foreground first-letter:uppercase">
                    {moon.label}
                  </span>
                  {moon.name}
                </>
              )}
            </p>
            {isElsewhere && (
              <Link
                href="/grimoire/lune"
                scroll={false}
                prefetch={false}
                onClick={() => setPicked(null)}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Revenir à ce soir
              </Link>
            )}
          </div>
        </BloomCard>
        <ul aria-label="Prochains rendez-vous" className="mt-4 grid grid-cols-2 gap-3">
          {coming.map(({ phase, name, date, when, href, label }) => (
            <li
              key={phase}
              className="relative rounded-3xl border border-border/60 bg-card p-4 text-card-foreground shadow-soft transition-[scale] duration-200 ease-soft active:scale-98"
            >
              <MoonPhase still illumination={phase === "full" ? 1 : 0} waxing className="size-6" />
              <Link
                href={href}
                scroll={false}
                prefetch={false}
                onClick={() => setPicked(date)}
                className="mt-2 block font-display text-lg/6 font-medium after:absolute after:inset-0 after:rounded-3xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {name}
              </Link>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="text-sm font-semibold">{when}</p>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}

function DayButton({
  day: { date, name, phase, illumination, waxing, label },
  selected,
  isToday,
  onSelect,
}: {
  day: ShownMoon;
  selected: boolean;
  isToday: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      // « 1 », comme à l'écran, et non « 1er » : la commande vocale cherche le texte affiché.
      aria-label={`${label.replace("1er", "1")}, ${name}`}
      aria-pressed={selected}
      aria-current={isToday ? "date" : undefined}
      className={cn(
        "flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-xl border border-transparent transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected ? "border-ring bg-sky" : isToday && "border-border",
      )}
    >
      <MoonPhase still illumination={illumination} waxing={waxing} className="size-6" />
      <span
        aria-hidden="true"
        className={cn(
          "text-xs tabular-nums",
          PRINCIPAL.has(phase) || selected ? "font-bold" : "font-medium text-muted-foreground",
        )}
      >
        {Number(date.slice(8))}
      </span>
    </button>
  );
}
