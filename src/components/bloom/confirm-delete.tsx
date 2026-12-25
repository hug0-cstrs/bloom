"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

/** Bouton de suppression, qui pose toujours la question avant d'agir. */
export function ConfirmDelete({
  name,
  label,
  consequence,
  pending,
  onConfirm,
}: {
  name: string;
  label: string;
  /** Ce qui disparaît, et ce qui reste. */
  consequence: ReactNode;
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
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false} className="gap-3 rounded-3xl p-6">
          <DialogTitle className="font-display text-xl wrap-anywhere">
            Supprimer « {name} » ?
          </DialogTitle>
          <DialogDescription>{consequence}</DialogDescription>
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
