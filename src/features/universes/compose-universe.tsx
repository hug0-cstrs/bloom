"use client";

import { ListChecksIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { OFFLINE } from "@/lib/notify";
import { setUniverseItems } from "./actions";

type Choice = { id: string; name: string; chosen: boolean };
type Choices = { id: string; routines: Choice[]; habits: Choice[] };

/** Bouton et feuille où l'on coche ce que l'univers rassemble, enregistré en une seule fois. */
export function ComposeUniverse({ primary, ...choices }: Choices & { primary: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant={primary ? "default" : "outline"}
        size="lg"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="w-full"
      >
        <ListChecksIcon aria-hidden="true" />
        Composer cet univers
      </Button>
      <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
        <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
          <div className="px-6 pt-6 pb-4">
            <DrawerTitle>Composer cet univers</DrawerTitle>
            <DrawerDescription>
              Coche ce qui lui ressemble. Rien ne quitte tes autres univers.
            </DrawerDescription>
          </div>
          <ComposeForm {...choices} onDone={() => setOpen(false)} />
        </DrawerContent>
      </Drawer>
    </>
  );
}

function ComposeForm({ id, routines, habits, onDone }: Choices & { onDone: () => void }) {
  const [chosen, setChosen] = useState(
    () => new Set([...routines, ...habits].flatMap((item) => (item.chosen ? [item.id] : []))),
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function toggle(item: string, checked: boolean) {
    setChosen((current) => {
      const next = new Set(current);
      if (checked) next.add(item);
      else next.delete(item);
      return next;
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const pick = (choices: Choice[]) =>
      choices.flatMap((choice) => (chosen.has(choice.id) ? [choice.id] : []));
    startTransition(async () => {
      const result = await setUniverseItems({
        id,
        routines: pick(routines),
        habits: pick(habits),
      }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success("Univers enregistré.");
      onDone();
    });
  }

  if (routines.length === 0 && habits.length === 0) {
    return (
      <div className="space-y-6 px-6 pb-safe-6">
        <p className="text-muted-foreground">
          Crée d&apos;abord une routine ou une habitude : tu pourras ensuite la ranger ici.
        </p>
        <Link href="/routines/nouvelle" className={buttonVariants({ size: "lg" })}>
          Créer une routine
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-6 pb-2">
        <ChoiceList title="Routines" choices={routines} chosen={chosen} onToggle={toggle} />
        <ChoiceList title="Habitudes" choices={habits} chosen={chosen} onToggle={toggle} />
      </div>
      {/* Hors du défilement : le bouton reste visible sous une longue liste. */}
      <div className="space-y-3 border-t border-border/60 px-6 pt-4 pb-safe-6">
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {error}
        </p>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}

function ChoiceList({
  title,
  choices,
  chosen,
  onToggle,
}: {
  title: string;
  choices: Choice[];
  chosen: ReadonlySet<string>;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const fieldId = useId();
  if (choices.length === 0) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{title}</legend>
      <ul className="mt-1 divide-y divide-border/60">
        {choices.map(({ id, name }) => (
          <li key={id} className="flex items-center gap-3">
            <label
              htmlFor={`${fieldId}-${id}`}
              className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center py-2 wrap-anywhere"
            >
              {name}
            </label>
            <Checkbox
              id={`${fieldId}-${id}`}
              checked={chosen.has(id)}
              onCheckedChange={(checked) => onToggle(id, checked)}
              className="size-6 rounded-sm after:-inset-2.75 data-checked:border-gold data-checked:bg-gold data-checked:text-gold-foreground dark:data-checked:bg-gold"
            />
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
