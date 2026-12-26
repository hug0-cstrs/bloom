"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { CHIP, PICKER, pickOne } from "@/components/bloom/choice";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { LocalDate } from "@/lib/dates";
import { OFFLINE } from "@/lib/notify";
import { saveWorkout } from "./actions";
import {
  FEELINGS,
  findLast,
  FIRST_DAY,
  KIND_LABELS,
  KINDS,
  lastTimeText,
  MAX_EXERCISE_NAME,
  MAX_EXERCISES,
  MAX_MINUTES,
  MAX_NOTE,
  readExercises,
  readWhole,
  toDraft,
  type DraftExercise,
  type Kind,
  type LastTime,
  type Workout,
} from "./logic";

type FormProps = {
  today: LocalDate;
  history: LastTime[];
  onRemove: (workout: Workout) => void;
};

/**
 * Feuille d'une séance, nouvelle ou déjà notée. `workout` reste rempli pendant la fermeture,
 * pour que son contenu ne change pas sous les yeux.
 */
export function WorkoutSheet({
  open,
  onOpenChange,
  workout,
  ...form
}: FormProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workout: Workout | null;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div>
            <DrawerTitle>{workout ? "Modifier la séance" : "Nouvelle séance"}</DrawerTitle>
            <DrawerDescription>Seul le type compte, le reste est facultatif.</DrawerDescription>
          </div>
          <WorkoutForm initial={workout} onDone={() => onOpenChange(false)} {...form} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function WorkoutForm({
  initial,
  today,
  history,
  onDone,
  onRemove,
}: FormProps & { initial: Workout | null; onDone: () => void }) {
  const fieldId = useId();
  // Le même identifiant à chaque essai : après une coupure, la séance n'est pas en double.
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [kind, setKind] = useState<Kind | "">(initial?.kind ?? "");
  const [date, setDate] = useState(initial?.date ?? today);
  const [duration, setDuration] = useState(initial?.minutes ? String(initial.minutes) : "");
  const [feeling, setFeeling] = useState(initial?.feeling ?? null);
  const [note, setNote] = useState(initial?.note ?? "");
  const [exercises, setExercises] = useState<DraftExercise[]>(
    () => initial?.exercises.map((item, index) => toDraft(item, `e${index}`)) ?? [],
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const added = useRef(0);
  const focusKey = useRef<string | null>(null);

  function patch(key: string, change: Partial<DraftExercise>) {
    setExercises((all) => all.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }

  function addExercise() {
    const key = `n${added.current++}`;
    focusKey.current = key;
    setExercises((all) => [...all, { key, exercise: "", sets: "", reps: "", weight: "" }]);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const minutes = readWhole(duration, MAX_MINUTES);
    const detail = readExercises(exercises);
    const problem = !kind
      ? "Choisis un type de séance."
      : !date || date > today || date < FIRST_DAY
        ? "Choisis un jour passé, ou aujourd'hui."
        : minutes === undefined
          ? `Une durée va de 1 à ${MAX_MINUTES} minutes, sans virgule.`
          : "problem" in detail
            ? detail.problem
            : "";
    setError(problem);
    if (problem || !kind || minutes === undefined || "problem" in detail) return;

    startTransition(async () => {
      const result = await saveWorkout({
        id,
        date,
        kind,
        minutes,
        feeling,
        note,
        exercises: detail,
      }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(initial ? "Séance enregistrée." : "Séance notée.");
      onDone();
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Type</legend>
        <ToggleGroup
          value={kind ? [kind] : []}
          onValueChange={pickOne<Kind | "">(kind, setKind)}
          className="flex w-full flex-wrap gap-2"
        >
          {KINDS.map((item) => (
            <ToggleGroupItem key={item} value={item} className={CHIP}>
              {KIND_LABELS[item]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${fieldId}-date`}>Jour</Label>
          <Input
            id={`${fieldId}-date`}
            type="date"
            value={date}
            min={FIRST_DAY}
            max={today}
            onChange={(event) => setDate(event.target.value)}
            className={PICKER}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor={`${fieldId}-duration`}>Durée (min)</Label>
          <Input
            id={`${fieldId}-duration`}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            inputMode="numeric"
            maxLength={3}
            autoComplete="off"
            enterKeyHint="done"
          />
        </div>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Ton ressenti</legend>
        <ToggleGroup
          value={feeling ? [String(feeling)] : []}
          onValueChange={(value) => {
            // Toucher le ressenti choisi le retire : il reste facultatif.
            const next = value.find((item) => item !== String(feeling));
            setFeeling(next ? Number(next) : null);
          }}
          className="flex w-full flex-wrap gap-2"
        >
          {FEELINGS.map((label, index) => (
            <ToggleGroupItem key={label} value={String(index + 1)} className={CHIP}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Exercices</legend>
        {exercises.length > 0 && (
          <ul className="mb-3 space-y-3">
            {exercises.map((item, index) => (
              <li key={item.key} className="space-y-3 rounded-3xl border border-border/60 p-4">
                <ExerciseFields
                  item={item}
                  index={index}
                  listId={`${fieldId}-known`}
                  last={findLast(history, item.exercise, { workout: id, date })}
                  autoFocus={(input) => {
                    if (input && focusKey.current === item.key) {
                      focusKey.current = null;
                      input.focus();
                    }
                  }}
                  onChange={(change) => patch(item.key, change)}
                  onRemove={() => setExercises((all) => all.filter(({ key }) => key !== item.key))}
                />
              </li>
            ))}
          </ul>
        )}
        <datalist id={`${fieldId}-known`}>
          {history.map(({ exercise }) => (
            <option key={exercise} value={exercise} />
          ))}
        </datalist>
        <Button
          type="button"
          variant="secondary"
          disabled={exercises.length >= MAX_EXERCISES}
          onClick={addExercise}
          className="w-full"
        >
          <PlusIcon aria-hidden="true" />
          Ajouter un exercice
        </Button>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-note`}>Note</Label>
        <Textarea
          id={`${fieldId}-note`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={MAX_NOTE}
          className="max-h-40"
        />
      </div>

      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : initial ? "Enregistrer" : "Noter la séance"}
        </Button>
        {/* Sans question : « Annuler » rend la séance entière. */}
        {initial && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={() => {
              onDone();
              onRemove(initial);
            }}
            className="w-full text-destructive"
          >
            Supprimer la séance
          </Button>
        )}
      </div>
    </form>
  );
}

const NUMBERS = [
  { name: "sets", label: "Séries", inputMode: "numeric", maxLength: 2 },
  { name: "reps", label: "Répétitions", inputMode: "numeric", maxLength: 3 },
  { name: "weight", label: "Charge (kg)", inputMode: "decimal", maxLength: 6 },
] as const;

function ExerciseFields({
  item,
  index,
  listId,
  last,
  autoFocus,
  onChange,
  onRemove,
}: {
  item: DraftExercise;
  index: number;
  listId: string;
  last: LastTime | null;
  autoFocus: (input: HTMLInputElement | null) => void;
  onChange: (change: Partial<DraftExercise>) => void;
  onRemove: () => void;
}) {
  const base = useId();
  const name = item.exercise.trim();
  const untouched = !item.sets && !item.reps && !item.weight;
  return (
    <div role="group" aria-label={name || `Exercice ${index + 1}`} className="space-y-3">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor={`${base}-name`}>Exercice {index + 1}</Label>
          <Input
            id={`${base}-name`}
            ref={autoFocus}
            value={item.exercise}
            onChange={(event) => onChange({ exercise: event.target.value })}
            list={listId}
            maxLength={MAX_EXERCISE_NAME}
            autoComplete="off"
            enterKeyHint="done"
            aria-describedby={last ? `${base}-last` : undefined}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Retirer : ${name || `exercice ${index + 1}`}`}
          onClick={onRemove}
          className="text-muted-foreground"
        >
          <Trash2Icon />
        </Button>
      </div>
      {last && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p id={`${base}-last`} className="text-sm text-muted-foreground">
            {lastTimeText(last)}
          </p>
          {untouched && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const { sets, reps, weight } = toDraft(last, item.key);
                onChange({ sets, reps, weight });
              }}
            >
              Reprendre
            </Button>
          )}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {NUMBERS.map(({ name: field, label, ...input }) => (
          <div key={field} className="min-w-0 space-y-1.5">
            <Label htmlFor={`${base}-${field}`} className="text-xs whitespace-nowrap">
              {label}
            </Label>
            <Input
              id={`${base}-${field}`}
              value={item[field]}
              onChange={(event) => onChange({ [field]: event.target.value })}
              autoComplete="off"
              enterKeyHint="done"
              {...input}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
