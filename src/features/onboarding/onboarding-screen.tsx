"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";
import { useRef, type ReactNode } from "react";

/**
 * Écran d'onboarding plein écran, nommé par son titre visible : focus piégé, Échap et « Passer » ferment,
 * le fond est inerte. L'apparition reste un fondu (opacity seulement).
 */
export function OnboardingScreen({
  open,
  onClose,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Popup
          ref={popup}
          // Au clavier, le premier bouton ; sinon l'écran lui-même, sans anneau de focus parasite.
          initialFocus={(type) => (type === "keyboard" ? true : popup.current)}
          className={cn(
            "fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-page outline-none",
            "transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
        >
          <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-safe-4 pb-safe-6">
            {children}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const OnboardingTitle = DialogPrimitive.Title;
export const OnboardingDescription = DialogPrimitive.Description;

/** Points de progression, décoratifs : l'écran dit déjà où l'on en est. */
export function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div aria-hidden="true" className="flex justify-center gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-1.5 rounded-full",
            index === current ? "w-6 bg-foreground" : "w-1.5 bg-muted-foreground/40",
          )}
        />
      ))}
    </div>
  );
}
