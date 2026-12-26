"use client";

import { ListChecksIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { ChoiceList, toggled, type Choice } from "@/components/bloom/choice-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { OFFLINE } from "@/lib/notify";
import { setUniverseItems } from "./actions";

type Item = Choice & { chosen: boolean };
type Choices = { id: string; routines: Item[]; habits: Item[] };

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
    setChosen((current) => toggled(current, item, checked));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const pick = (choices: Item[]) =>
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
