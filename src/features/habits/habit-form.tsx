"use client";

import { cn } from "cn";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { CHIP, DaysField } from "@/components/bloom/choice";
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
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ActionResult } from "@/lib/actions";
import { OFFLINE } from "@/lib/notify";
import { archiveHabit, deleteHabit, restoreHabit, saveHabit } from "./actions";
import {
  HABIT_COLORS,
  HABIT_ICONS,
  ICON_NAMES,
  type HabitColor,
  type HabitIconName,
} from "./icons";
import type { HabitInput } from "./schemas";

export type HabitFormInitial = HabitInput & { archived?: boolean; isWater?: boolean };

/** Un choix unique parmi des puces : toucher la puce active ne la retire pas. */
const pick =
  <T extends string>(current: T, set: (value: T) => void) =>
  (value: string[]) => {
    const next = value.find((item) => item !== current) as T | undefined;
    if (next) set(next);
  };

export function HabitForm({ initial }: { initial: HabitFormInitial }) {
  const id = initial.id ?? null;
  const router = useRouter();
  const fieldId = useId();
  const [name, setName] = useState(initial.name);
  const [icon, setIcon] = useState<HabitIconName>(initial.icon);
  const [color, setColor] = useState<HabitColor>(initial.color);
  const [target, setTarget] = useState(String(initial.target));
  const [unit, setUnit] = useState(initial.unit ?? "");
  const [days, setDays] = useState(initial.days.map(String));
  const [sport, setSport] = useState(initial.sport);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function reset() {
    setName(initial.name);
    setIcon(initial.icon);
    setColor(initial.color);
    setTarget(String(initial.target));
    setUnit(initial.unit ?? "");
    setDays(initial.days.map(String));
    setSport(initial.sport);
  }

  /** Lance une action, puis revient à la liste avec un message. */
  function run(action: () => Promise<ActionResult<unknown>>, done: string) {
    setError("");
    startTransition(async () => {
      const result = await action().catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(done);
      // Next garde la page quittée : le formulaire de création revient à zéro.
      if (!id) reset();
      router.push("/suivi");
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const goal = Number(target);
    const problem = !name.trim()
      ? "Donne un nom à ton habitude."
      : !/^\d+$/.test(target.trim()) || goal < 1 || goal > 1000
        ? "L'objectif va de 1 à 1000 par jour, sans virgule."
        : "";
    setError(problem);
    if (problem) return;
    const habit: HabitInput = {
      id,
      name,
      icon,
      color,
      target: goal,
      unit,
      days: days.map(Number),
      sport,
    };
    run(() => saveHabit(habit), id ? "Habitude enregistrée." : "Habitude créée.");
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

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Icône</legend>
        <ToggleGroup
          value={[icon]}
          onValueChange={pick(icon, setIcon)}
          className="grid w-full grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2"
        >
          {ICON_NAMES.map((item) => {
            const { icon: Icon, label } = HABIT_ICONS[item];
            return (
              <ToggleGroupItem
                key={item}
                value={item}
                aria-label={label}
                className={cn(CHIP, "size-11 justify-self-center px-0")}
              >
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Couleur</legend>
        <ToggleGroup
          value={[color]}
          onValueChange={pick(color, setColor)}
          className="flex w-full flex-wrap gap-2"
        >
          {HABIT_COLORS.map((item) => (
            <ToggleGroupItem key={item.name} value={item.name} className={cn(CHIP, "gap-2 pl-2")}>
              <span
                aria-hidden="true"
                className={cn("size-7 rounded-full border border-border/60", item.className)}
              />
              <span className={cn(item.garden && "garden:hidden")}>{item.label}</span>
              {item.garden && <span className="hidden garden:inline">{item.garden}</span>}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>

      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-target`}>Objectif / jour</Label>
          <Input
            id={`${fieldId}-target`}
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${fieldId}-unit`}>Unité (facultatif)</Label>
          <Input
            id={`${fieldId}-unit`}
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            maxLength={20}
            autoComplete="off"
            placeholder="verres, min, pages…"
          />
        </div>
      </div>

      <DaysField id={`${fieldId}-days`} value={days} onChange={setDays} />

      {!initial.isWater && (
        <div className="space-y-1">
          <label className="flex min-h-11 items-center justify-between gap-4 font-semibold">
            Compte dans la carte Sport
            <Switch
              checked={sport}
              onCheckedChange={setSport}
              aria-describedby={`${fieldId}-sport`}
            />
          </label>
          <p id={`${fieldId}-sport`} className="text-sm text-muted-foreground">
            Chaque jour tenu devient une séance dans Mon suivi. Une seule habitude à la fois.
          </p>
        </div>
      )}

      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : id ? "Enregistrer" : "Créer l'habitude"}
        </Button>
        {id && !initial.archived && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={() => run(() => archiveHabit({ id }), "Habitude archivée.")}
            className="w-full"
          >
            Archiver l&apos;habitude
          </Button>
        )}
        {id && initial.archived && (
          <>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={pending}
              onClick={() => run(() => restoreHabit({ id }), "Habitude réactivée.")}
              className="w-full"
            >
              Réactiver l&apos;habitude
            </Button>
            <DeleteHabit
              name={initial.name}
              pending={pending}
              onConfirm={() => run(() => deleteHabit({ id }), "Habitude supprimée.")}
            />
          </>
        )}
      </div>
    </form>
  );
}

function DeleteHabit({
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
        Supprimer définitivement
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="gap-3 rounded-3xl p-6">
          <DialogTitle className="font-display text-xl">Supprimer « {name} » ?</DialogTitle>
          <DialogDescription>
            Tout son historique disparaîtra avec elle, séries comprises. Ce n&apos;est pas
            réversible.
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
