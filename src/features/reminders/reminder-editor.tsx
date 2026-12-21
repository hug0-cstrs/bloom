"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CHIP, DaysField, PICKER } from "@/components/bloom/choice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatEvery } from "./logic";
import { INTERVALS, type Schedule } from "./schemas";

type Kind = Schedule["kind"];
type Every = (typeof INTERVALS)[number];

const KIND_LABELS: Record<Kind, string> = {
  once: "Une fois",
  recurring: "Régulier",
  interval: "Intervalle",
};

/** Choix d'un seul élément : toucher l'élément actif ne le retire pas. */
function pick<T extends string>(current: T, value: string[], apply: (next: T) => void) {
  const next = value.find((item) => item !== current) as T | undefined;
  if (next) apply(next);
}

/**
 * Formulaire d'un rappel : une fois, régulier ou par intervalle.
 * `onSubmit` renvoie un message d'erreur, ou `null` quand c'est enregistré.
 */
export function ReminderEditor({
  initial,
  initialTitle = "",
  withTitle = false,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Schedule;
  initialTitle?: string;
  /** Un rappel libre a son propre titre ; un rappel lié prend celui de son objet. */
  withTitle?: boolean;
  submitLabel: string;
  onSubmit: (title: string, schedule: Schedule) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const id = useId();
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [title, setTitle] = useState(initialTitle);
  const [date, setDate] = useState(initial.kind === "once" ? initial.date : "");
  const [time, setTime] = useState(initial.kind === "interval" ? "08:00" : initial.time);
  const [days, setDays] = useState(initial.kind === "once" ? [] : initial.days.map(String));
  const [every, setEvery] = useState<Every>(initial.kind === "interval" ? initial.every : 120);
  const [start, setStart] = useState(initial.kind === "interval" ? initial.start : "09:00");
  const [end, setEnd] = useState(initial.kind === "interval" ? initial.end : "19:00");
  const [error, setError] = useState("");
  const [pending, startSaving] = useTransition();

  function schedule(): Schedule | string {
    const weekdays = days.map(Number);
    if (kind === "once") {
      if (!date || !time) return "Choisis un jour et une heure.";
      return { kind, date, time };
    }
    if (kind === "recurring") {
      if (!time) return "Choisis une heure.";
      return { kind, time, days: weekdays };
    }
    if (!start || !end) return "Choisis le début et la fin de la plage.";
    if (start >= end) return "La plage doit finir après son début.";
    return { kind, every, start, end, days: weekdays };
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (withTitle && !title.trim()) {
      setError("Donne un titre à ton rappel.");
      return;
    }
    const next = schedule();
    if (typeof next === "string") {
      setError(next);
      return;
    }
    setError("");
    startSaving(async () => {
      const failure = await onSubmit(title.trim(), next);
      if (failure) setError(failure);
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-5" aria-describedby={`${id}-error`}>
      {withTitle && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-title`}>Titre</Label>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={30}
            autoComplete="off"
            placeholder="Appeler maman"
          />
        </div>
      )}

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Quand</legend>
        <ToggleGroup
          value={[kind]}
          onValueChange={(value) => pick(kind, value, setKind)}
          className="flex w-full flex-wrap gap-2"
        >
          {(Object.keys(KIND_LABELS) as Kind[]).map((item) => (
            <ToggleGroupItem key={item} value={item} className={CHIP}>
              {KIND_LABELS[item]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      {kind === "once" && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor={`${id}-date`}>Jour</Label>
            <Input
              id={`${id}-date`}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={PICKER}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-time`}>Heure</Label>
            <Input
              id={`${id}-time`}
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className={PICKER}
            />
          </div>
        </div>
      )}

      {kind === "recurring" && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-time`}>Heure</Label>
          <Input
            id={`${id}-time`}
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className={PICKER}
          />
        </div>
      )}

      {kind === "interval" && (
        <>
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold">Toutes les</legend>
            <ToggleGroup
              value={[String(every)]}
              onValueChange={(value) =>
                pick(String(every), value, (next) => setEvery(Number(next) as Every))
              }
              className="flex w-full flex-wrap gap-2"
            >
              {INTERVALS.map((minutes) => (
                <ToggleGroupItem key={minutes} value={String(minutes)} className={CHIP}>
                  {formatEvery(minutes)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`${id}-start`}>De</Label>
              <Input
                id={`${id}-start`}
                type="time"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className={PICKER}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${id}-end`}>À</Label>
              <Input
                id={`${id}-end`}
                type="time"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                className={PICKER}
              />
            </div>
          </div>
        </>
      )}

      {kind !== "once" && <DaysField id={`${id}-days`} value={days} onChange={setDays} />}

      <p id={`${id}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>

      <div className="flex gap-3">
        {onCancel && (
          <Button type="button" variant="ghost" size="lg" className="flex-1" onClick={onCancel}>
            Annuler
          </Button>
        )}
        <Button type="submit" size="lg" className="flex-1" aria-disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
