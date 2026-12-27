"use client";

import { MinusIcon, MoonIcon, PlusIcon } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { BarChart } from "@/components/bloom/bar-chart";
import { BloomCard } from "@/components/bloom/card";
import { SparkleIcon } from "@/components/bloom/icons";
import { StarScale } from "@/components/bloom/star-scale";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAddToHabit, usePendingValue } from "@/features/habits/use-add";
import { useOutbox, usePending } from "@/features/offline/use-outbox";
import type { LocalDate } from "@/lib/dates";
import { Carafe } from "./carafe";
import { ENERGY_LABELS, formatSleep, sleepMood } from "./logic";

const TITLE = "font-sans text-[0.9375rem] font-semibold";

/** Données d'un graphique, préparées par le serveur. */
export type ChartData = {
  values: (number | null)[];
  labels: string[];
  highlight?: number;
  summary: string;
};

export function WaterCard({
  habit,
  date,
  value,
  chart,
  detail,
}: {
  habit: { id: string; name: string; unit: string | null; target: number } | null;
  /** Jour où l'on note ; `null` pour une période passée, en lecture seule. */
  date: LocalDate | null;
  value: number;
  chart: ChartData & { goal: number };
  /** « 4 jours sur 7 à l'objectif » */
  detail: string;
}) {
  const add = useAddToHabit(date ?? "");
  const valueOf = usePendingValue(date);

  if (!habit) {
    return (
      <BloomCard role="region" aria-labelledby="suivi-eau" className="flex flex-col gap-3">
        <h2 id="suivi-eau" className={TITLE}>
          Hydratation
        </h2>
        <p className="text-sm text-muted-foreground">
          Aucune habitude d&apos;eau pour l&apos;instant.
        </p>
      </BloomCard>
    );
  }

  const unit = habit.unit ?? "verres";
  const shown = valueOf({ id: habit.id, value });
  const change = (delta: number) => add({ ...habit, value: shown }, delta);

  return (
    <BloomCard role="region" aria-labelledby="suivi-eau" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="suivi-eau" className={TITLE}>
          Hydratation
        </h2>
        {date && (
          <p className="text-sm text-muted-foreground tabular-nums">
            <span aria-hidden="true">
              {shown}/{habit.target}
            </span>
            <span className="sr-only">
              {shown} {unit} sur {habit.target}
            </span>
          </p>
        )}
      </div>
      {date ? (
        <>
          <div className="grid place-items-center">
            <Carafe level={shown / habit.target} />
          </div>
          <div role="group" aria-label={habit.name} className="flex justify-between">
            <Button
              variant="outline"
              size="icon"
              aria-label="Retirer un verre"
              aria-disabled={shown <= 0}
              onClick={() => shown > 0 && change(-1)}
              className="aria-disabled:opacity-40"
            >
              <MinusIcon />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              aria-label="Ajouter un verre"
              onClick={() => change(1)}
              className="bg-sky hover:bg-sky/80"
            >
              <PlusIcon />
            </Button>
          </div>
          <p aria-live="polite" className="sr-only">
            {shown} {unit} sur {habit.target}
          </p>
        </>
      ) : (
        <>
          <BarChart {...chart} />
          <p className="text-sm text-muted-foreground">{detail}</p>
        </>
      )}
    </BloomCard>
  );
}

export function EnergyCard({
  date,
  value,
  average,
}: {
  /** Jour où l'on note ; `null` : moyenne de la période, en lecture seule. */
  date: LocalDate | null;
  value: number | null;
  average: number | null;
}) {
  const { push } = useOutbox();
  const pending = usePending("energy").find(({ input }) => input.date === date);
  const shown = pending ? pending.input.energy : value;

  const level = date ? shown : average === null ? null : Math.round(average);
  return (
    <BloomCard role="region" aria-labelledby="suivi-energie" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="suivi-energie" className={TITLE}>
          Énergie
        </h2>
        {!date && average !== null && (
          <p className="text-sm text-muted-foreground tabular-nums">
            <span aria-hidden="true">{String(average).replace(".", ",")}/5</span>
            <span className="sr-only">{String(average).replace(".", ",")} sur 5 en moyenne</span>
          </p>
        )}
      </div>
      {date ? (
        <StarScale
          label="Énergie du jour"
          value={shown}
          onValueChange={(next) => push("energy", { date, energy: next })}
        />
      ) : (
        <div aria-hidden="true" className="flex justify-between text-input">
          {[1, 2, 3, 4, 5].map((star) => (
            <SparkleIcon
              key={star}
              className={level !== null && star <= level ? "fill-gold stroke-gold" : undefined}
            />
          ))}
        </div>
      )}
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {level !== null ? ENERGY_LABELS[level] : date ? "Comment va ton énergie ?" : "Rien de noté"}
      </p>
    </BloomCard>
  );
}

export function SleepCard({
  date,
  minutes,
  average,
  chart,
}: {
  /** Jour du réveil où l'on note ; `null` : vue de la période. */
  date: LocalDate | null;
  minutes: number | null;
  average: number | null;
  chart: ChartData;
}) {
  const { push } = useOutbox();
  const pending = usePending("sleep").find(({ input }) => input.date === date);
  const shown = pending ? pending.input.minutes : minutes;
  const [open, setOpen] = useState(false);
  const shownValue = date ? shown : average;

  return (
    <BloomCard role="region" aria-labelledby="suivi-sommeil" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="suivi-sommeil" className={TITLE}>
          Sommeil
        </h2>
        <MoonIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
      </div>
      <div>
        <p className="font-display text-3xl/9">
          {shownValue !== null ? formatSleep(shownValue) : "—"}
        </p>
        <p className="text-sm text-muted-foreground">
          {date
            ? shown === null
              ? "Nuit pas encore notée"
              : "Ta dernière nuit"
            : average === null
              ? "Aucune nuit notée"
              : sleepMood(average)}
        </p>
      </div>
      {date ? (
        <>
          <Button variant="outline" onClick={() => setOpen(true)}>
            {shown === null ? "Noter ma nuit" : "Modifier"}
          </Button>
          <SleepSheet
            open={open}
            onOpenChange={setOpen}
            minutes={shown}
            onSave={(next) => push("sleep", { date, minutes: next })}
          />
        </>
      ) : (
        <BarChart {...chart} />
      )}
    </BloomCard>
  );
}

function SleepSheet({
  open,
  onOpenChange,
  minutes,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  minutes: number | null;
  onSave: (minutes: number | null) => void;
}) {
  const fieldId = useId();
  const [hours, setHours] = useState(minutes === null ? "" : String(Math.floor(minutes / 60)));
  const [rest, setRest] = useState(minutes === null ? "" : String(minutes % 60));
  const [error, setError] = useState("");

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const h = hours.trim() === "" ? 0 : Number(hours);
    const m = rest.trim() === "" ? 0 : Number(rest);
    const valid =
      /^\d*$/.test(hours.trim()) &&
      /^\d*$/.test(rest.trim()) &&
      (hours.trim() !== "" || rest.trim() !== "") &&
      h <= 24 &&
      m <= 59 &&
      h * 60 + m <= 1440;
    if (!valid) {
      setError("Indique des heures (0 à 24) et des minutes (0 à 59).");
      return;
    }
    setError("");
    onSave(h * 60 + m);
    onOpenChange(false);
  }

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <form onSubmit={save} noValidate className="space-y-6 px-6 pt-6 pb-safe-6">
          <div className="text-center">
            <DrawerTitle>Ta nuit</DrawerTitle>
            <DrawerDescription>Combien de temps as-tu dormi ?</DrawerDescription>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`${fieldId}-h`}>Heures</Label>
              <Input
                id={`${fieldId}-h`}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
                inputMode="numeric"
                maxLength={2}
                autoComplete="off"
                aria-describedby={`${fieldId}-error`}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${fieldId}-m`}>Minutes</Label>
              <Input
                id={`${fieldId}-m`}
                value={rest}
                onChange={(event) => setRest(event.target.value)}
                inputMode="numeric"
                maxLength={2}
                autoComplete="off"
                aria-describedby={`${fieldId}-error`}
              />
            </div>
          </div>
          <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
            {error}
          </p>
          <div className="space-y-3">
            <Button type="submit" size="lg" className="w-full">
              Enregistrer
            </Button>
            {minutes !== null && (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="w-full"
                onClick={() => {
                  onSave(null);
                  onOpenChange(false);
                }}
              >
                Effacer cette nuit
              </Button>
            )}
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
