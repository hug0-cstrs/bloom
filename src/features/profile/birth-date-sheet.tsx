"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { PICKER } from "@/components/bloom/choice";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OFFLINE } from "@/lib/notify";
import { updateBirthDate } from "./actions";
import { BirthDateSchema, FIRST_BIRTH_DATE } from "./schemas";

type BirthDateProps = {
  birthDate: string | null;
  /** Journée en cours : le calendrier ne va pas plus loin. */
  today: string;
};

/** Date de naissance, depuis le profil ou depuis « Mon signe ». `children` : le bouton. */
export function BirthDateSheet({
  triggerClassName,
  children,
  ...props
}: BirthDateProps & { triggerClassName: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
      <DrawerTrigger render={<button type="button" className={triggerClassName} />}>
        {children}
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-5 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div className="space-y-1">
            <DrawerTitle>Ta date de naissance</DrawerTitle>
            <DrawerDescription>
              Elle sert seulement à trouver ton signe dans le grimoire. C&apos;est facultatif, et tu
              peux l&apos;effacer quand tu veux.
            </DrawerDescription>
          </div>
          <BirthDateForm {...props} onDone={() => setOpen(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function BirthDateForm({ birthDate, today, onDone }: BirthDateProps & { onDone: () => void }) {
  const id = useId();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(next: string | null) {
    const parsed = BirthDateSchema.safeParse({ birthDate: next });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await updateBirthDate(parsed.data).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(next ? "C'est noté." : "Ta date est effacée.");
      onDone();
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save(String(new FormData(event.currentTarget).get("birthDate")));
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={id}>Date de naissance</Label>
        <Input
          id={id}
          name="birthDate"
          type="date"
          min={FIRST_BIRTH_DATE}
          max={today}
          defaultValue={birthDate ?? ""}
          autoComplete="bday"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={PICKER}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Un instant…" : "Enregistrer"}
      </Button>
      {birthDate && (
        <Button
          variant="ghost"
          size="lg"
          disabled={pending}
          onClick={() => save(null)}
          className="w-full"
        >
          Effacer ma date
        </Button>
      )}
    </form>
  );
}
