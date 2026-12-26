import type { ReactNode } from "react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

/**
 * Feuille qui monte du bas, avec un titre et un formulaire. Son contenu repart de zéro à chaque
 * ouverture. Garde ce qu'elle montre pendant la fermeture : rien ne change sous les yeux.
 */
export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div>
            <DrawerTitle className="wrap-anywhere">{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </div>
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
