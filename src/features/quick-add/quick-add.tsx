"use client";

import { cn } from "cn";
import { PlusIcon, XIcon } from "lucide-react";
import { createContext, use, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useTaskSheet, type TaskDraft } from "@/features/tasks/task-sheet";

const OpenTaskContext = createContext<(draft: TaskDraft) => void>(() => undefined);
const CloseContext = createContext<() => void>(() => undefined);

/** Ferme l'ajout rapide et ouvre la feuille d'une nouvelle tâche. */
export const useOpenTask = () => use(OpenTaskContext);

/** Ferme l'ajout rapide, avant d'ouvrir une autre page. */
export const useCloseQuickAdd = () => use(CloseContext);

/**
 * Le ＋ et sa feuille. Le contenu est préparé par le serveur et arrive à part :
 * le bouton n'attend jamais les données.
 */
export function QuickAdd({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { openSheet, sheet } = useTaskSheet({ dueDate: null, isPriority: false });

  function openTask(draft: TaskDraft) {
    setOpen(false);
    openSheet(draft);
  }

  return (
    <>
      <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
        <DrawerTrigger
          render={
            <Button
              size="icon-lg"
              aria-label="Ajouter"
              className="relative -mt-6 bg-gold text-gold-foreground shadow-float before:absolute before:inset-0 before:-z-10 before:animate-breathe before:rounded-full before:bg-gold hover:bg-gold"
            />
          }
        >
          <PlusIcon className={cn("transition-transform duration-300", open && "rotate-45")} />
        </DrawerTrigger>
        {/* Ouverte souvent, d'un geste : elle reste prête, l'ouverture est immédiate. */}
        <DrawerContent
          keepMounted
          className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl"
        >
          <div className="space-y-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-safe-6">
            <div className="flex items-center justify-between gap-4">
              <DrawerTitle>Ajouter…</DrawerTitle>
              <DrawerClose render={<Button variant="ghost" size="icon" aria-label="Fermer" />}>
                <XIcon />
              </DrawerClose>
            </div>
            <CloseContext value={() => setOpen(false)}>
              <OpenTaskContext value={openTask}>{children}</OpenTaskContext>
            </CloseContext>
          </div>
        </DrawerContent>
      </Drawer>
      {sheet}
    </>
  );
}
