"use client";

import { cn } from "cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { ENTRY_TYPE_IDS, ENTRY_TYPES, type EntryType } from "./entry-types";

/** L'étiquette de la page : elle ouvre le choix du type. */
export function TypeSheet({
  type,
  onChange,
  disabled,
}: {
  type: EntryType;
  onChange: (type: EntryType) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { icon: Icon, label } = ENTRY_TYPES[type];

  return (
    <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
      <DrawerTrigger
        disabled={disabled}
        render={
          <Button
            variant="outline"
            aria-label={`Type de page : ${label}`}
            className="bg-card shadow-soft"
          />
        }
      >
        <Icon strokeWidth={1.5} />
        {label}
        <ChevronDownIcon className="size-4 text-muted-foreground" />
      </DrawerTrigger>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-4 overflow-y-auto overscroll-contain px-5 pt-4 pb-safe-6">
          <DrawerTitle>Quelle page veux-tu écrire ?</DrawerTitle>
          <ul className="space-y-1">
            {ENTRY_TYPE_IDS.map((id) => {
              const option = ENTRY_TYPES[id];
              const active = id === type;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setOpen(false);
                      onChange(id);
                    }}
                    className="flex min-h-14 w-full items-center gap-4 rounded-2xl px-3 text-left transition-colors hover:bg-muted aria-pressed:bg-muted"
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-full",
                        option.tint,
                      )}
                    >
                      <option.icon strokeWidth={1.5} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold">{option.label}</span>
                      <span className="block font-display text-sm text-muted-foreground italic">
                        {option.prompt}
                      </span>
                    </span>
                    {active && <CheckIcon className="size-5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
