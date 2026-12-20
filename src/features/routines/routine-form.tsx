"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { BloomCard } from "@/components/bloom/card";
import { SortableList } from "@/components/bloom/sortable-list";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PICKER } from "@/features/tasks/task-sheet";
import { OFFLINE } from "@/lib/notify";
import { deleteRoutine, saveRoutine } from "./actions";
import { MOMENT_LABELS, WEEKDAYS } from "./logic";
import { MOMENTS, type Moment, type RoutineInput } from "./schemas";

const MAX_STEPS = 50;

const CHIP =
  "h-11 rounded-full border border-border bg-card px-4 text-[0.9375rem] hover:bg-muted aria-pressed:border-transparent aria-pressed:bg-primary aria-pressed:text-primary-foreground";

/** Étape en cours de saisie : la durée reste du texte tant qu'elle n'est pas enregistrée. */
type DraftStep = {
  key: string;
  title: string;
  description: string;
  duration: string;
  detail: boolean;
};

// Clés stables entre le serveur et le navigateur : un tirage au hasard les ferait diverger.
const toDraft = (step: RoutineInput["steps"][number], index: number): DraftStep => ({
  key: `s${index}`,
  title: step.title,
  description: step.description ?? "",
  duration: step.durationMinutes?.toString() ?? "",
  detail: Boolean(step.description),
});

const firstSteps = (routine: RoutineInput): DraftStep[] =>
  routine.steps.length ? routine.steps.map(toDraft) : [emptyStep("s0")];

const emptyStep = (key: string): DraftStep => ({
  key,
  title: "",
  description: "",
  duration: "",
  detail: false,
});

/** Durée saisie : vide = aucune, sinon un nombre entier de minutes, sans quoi `undefined`. */
function readDuration(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const minutes = Number(text);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 600 ? minutes : undefined;
}

export function RoutineForm({ initial }: { initial: RoutineInput }) {
  const id = initial.id ?? null;
  const router = useRouter();
  const fieldId = useId();
  const [name, setName] = useState(initial.name);
  const [moment, setMoment] = useState<Moment>(initial.moment);
  const [days, setDays] = useState(initial.days.map(String));
  const [time, setTime] = useState(initial.scheduledTime?.slice(0, 5) ?? "");
  const [steps, setSteps] = useState(() => firstSteps(initial));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const focusKey = useRef<string | null>(null);
  const added = useRef(0);

  /** Next garde la page quittée telle quelle : une routine créée ne doit pas y rester en brouillon. */
  function reset() {
    setName(initial.name);
    setMoment(initial.moment);
    setDays(initial.days.map(String));
    setTime(initial.scheduledTime?.slice(0, 5) ?? "");
    setSteps(firstSteps(initial));
    setError("");
  }

  function patchStep(key: string, patch: Partial<DraftStep>) {
    setSteps((current) => current.map((step) => (step.key === key ? { ...step, ...patch } : step)));
  }

  function addStep() {
    const step = emptyStep(`n${added.current++}`);
    focusKey.current = step.key;
    setSteps((current) => [...current, step]);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const durations = steps.map((step) => readDuration(step.duration));
    const problem = !name.trim()
      ? "Donne un nom à ta routine."
      : steps.some((step) => !step.title.trim())
        ? "Chaque étape a besoin d'un titre."
        : durations.includes(undefined)
          ? "Une durée va de 1 à 600 minutes, sans virgule."
          : !form.checkValidity()
            ? "L'heure est incomplète."
            : "";
    setError(problem);
    if (problem) return;

    const routine: RoutineInput = {
      id,
      name,
      moment,
      scheduledTime: time || null,
      days: days.map(Number),
      steps: steps.map((step, index) => ({
        title: step.title,
        description: step.description,
        durationMinutes: durations[index] ?? null,
      })),
    };
    startTransition(async () => {
      const result = await saveRoutine(routine).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(id ? "Routine enregistrée." : "Routine créée.");
      if (!id) reset();
      router.push("/routines");
    });
  }

  function remove(routineId: string) {
    setError("");
    startTransition(async () => {
      const result = await deleteRoutine({ id: routineId }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success("Routine supprimée.");
      router.push("/routines");
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-7">
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-name`}>Nom</Label>
        <Input
          id={`${fieldId}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${fieldId}-error`}
        />
      </div>

      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-3 text-sm font-semibold">Moment</legend>
        <ToggleGroup
          value={[moment]}
          onValueChange={(value) => {
            // Un moment est toujours choisi : toucher le moment actif ne le retire pas.
            const next = value.find((item) => item !== moment) as Moment | undefined;
            if (next) setMoment(next);
          }}
          className="flex w-full flex-wrap gap-2"
        >
          {MOMENTS.map((item) => (
            <ToggleGroupItem key={item} value={item} className={CHIP}>
              {MOMENT_LABELS[item]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Jours</legend>
        <ToggleGroup
          multiple
          value={days}
          onValueChange={setDays}
          aria-describedby={`${fieldId}-days`}
          className="grid w-full grid-cols-7 gap-1"
        >
          {WEEKDAYS.map(({ day, short, name: dayName }) => (
            <ToggleGroupItem
              key={day}
              value={String(day)}
              className={`${CHIP} size-11 justify-self-center px-0`}
            >
              <span aria-hidden="true">{short}</span>
              <span className="sr-only">{dayName}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p id={`${fieldId}-days`} className="mt-2 text-sm text-muted-foreground">
          Aucun jour choisi : tous les jours.
        </p>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-time`}>Heure (facultatif)</Label>
        <Input
          id={`${fieldId}-time`}
          type="time"
          value={time}
          onChange={(event) => setTime(event.target.value)}
          className={`${PICKER} max-w-40`}
        />
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Étapes</legend>
        <SortableList
          items={steps.map((step) => ({ ...step, id: step.key }))}
          label={(step) =>
            step.title.trim() || `Étape ${steps.findIndex(({ key }) => key === step.key) + 1}`
          }
          onReorder={(keys) =>
            setSteps((current) =>
              keys.flatMap((key) => current.find((step) => step.key === key) ?? []),
            )
          }
        >
          {(step) => {
            const index = steps.findIndex(({ key }) => key === step.key);
            const base = `${fieldId}-step-${step.key}`;
            return (
              <BloomCard className="space-y-3 p-4">
                <div className="space-y-1.5">
                  <Label htmlFor={`${base}-title`}>Étape {index + 1}</Label>
                  <Input
                    id={`${base}-title`}
                    ref={(input) => {
                      if (input && focusKey.current === step.key) {
                        focusKey.current = null;
                        input.focus();
                      }
                    }}
                    value={step.title}
                    onChange={(event) => patchStep(step.key, { title: event.target.value })}
                    maxLength={120}
                    autoComplete="off"
                    enterKeyHint="done"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="w-24 space-y-1.5">
                    <Label htmlFor={`${base}-duration`}>Durée (min)</Label>
                    <Input
                      id={`${base}-duration`}
                      value={step.duration}
                      onChange={(event) => patchStep(step.key, { duration: event.target.value })}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={3}
                      autoComplete="off"
                      enterKeyHint="done"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    aria-expanded={step.detail}
                    aria-controls={`${base}-detail`}
                    onClick={() => patchStep(step.key, { detail: !step.detail })}
                    className="ml-auto"
                  >
                    Détail
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={steps.length === 1}
                    aria-label={`Retirer : ${step.title.trim() || `étape ${index + 1}`}`}
                    onClick={() =>
                      setSteps((current) => current.filter(({ key }) => key !== step.key))
                    }
                    className="text-muted-foreground"
                  >
                    <Trash2Icon />
                  </Button>
                </div>
                {step.detail && (
                  <div id={`${base}-detail`} className="space-y-1.5">
                    <Label htmlFor={`${base}-description`}>Détail de l&apos;étape</Label>
                    <Textarea
                      id={`${base}-description`}
                      value={step.description}
                      onChange={(event) => patchStep(step.key, { description: event.target.value })}
                      maxLength={500}
                      className="max-h-40"
                    />
                  </div>
                )}
              </BloomCard>
            );
          }}
        </SortableList>
        <Button
          type="button"
          variant="secondary"
          disabled={steps.length >= MAX_STEPS}
          onClick={addStep}
          className="mt-3 w-full"
        >
          <PlusIcon aria-hidden="true" />
          Ajouter une étape
        </Button>
      </fieldset>

      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : id ? "Enregistrer" : "Créer la routine"}
        </Button>
        {id && <DeleteRoutine name={initial.name} pending={pending} onConfirm={() => remove(id)} />}
      </div>
    </form>
  );
}

function DeleteRoutine({
  name,
  pending,
  onConfirm,
}: {
  name: string;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Quitter l'écran referme la question : elle ne doit pas attendre au retour.
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="lg"
        disabled={pending}
        onClick={() => setOpen(true)}
        className="w-full text-destructive"
      >
        Supprimer la routine
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="gap-3 rounded-3xl p-6">
          <DialogTitle className="font-display text-xl">Supprimer « {name} » ?</DialogTitle>
          <DialogDescription>
            Ses étapes et sa progression disparaîtront avec elle. Ce n&apos;est pas réversible.
          </DialogDescription>
          <DialogFooter className="-mx-6 mt-3 -mb-6 rounded-b-3xl p-6">
            <DialogClose render={<Button variant="outline" size="lg" />}>Garder</DialogClose>
            <Button
              variant="destructive"
              size="lg"
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
