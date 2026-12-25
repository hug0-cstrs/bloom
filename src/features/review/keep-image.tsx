"use client";

import { ImageDownIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { prepareFile, SaveFileLink, type PreparedFile } from "@/components/bloom/save-file";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { WeekSummary } from "./logic";

/**
 * La page du bilan et son image. Le dessin se fait sur l'appareil, à partir de `summary` et des
 * fleurs et météos de `children` : le journal, affiché ailleurs, ne peut pas s'y glisser.
 */
export function KeepImage({ summary, children }: { summary: WeekSummary; children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<PreparedFile | null>(null);
  const [open, setOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    if (!image) return;
    return () => URL.revokeObjectURL(image.url);
  }, [image]);

  async function keep() {
    if (!page.current) return;
    setDrawing(true);
    try {
      const { drawWeek } = await import("./week-image");
      setImage(prepareFile(await drawWeek(summary, page.current)));
      setOpen(true);
    } catch (error) {
      console.error("[Bloom] Image du bilan non dessinée", error);
      toast.error("L'image n'a pas pu être préparée. Réessaie dans un instant.");
    }
    setDrawing(false);
  }

  return (
    <div className="space-y-4">
      <div ref={page}>{children}</div>
      <Button
        size="lg"
        variant="outline"
        aria-disabled={drawing}
        onClick={drawing ? undefined : keep}
        className="w-full bg-card aria-disabled:opacity-70"
      >
        <ImageDownIcon aria-hidden="true" />
        {drawing ? "Préparation…" : "Garder en image"}
      </Button>
      <Drawer open={open} onOpenChange={setOpen} showSwipeHandle>
        <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
          <div className="space-y-5 px-6 pt-6 pb-safe-6 text-center">
            <DrawerTitle>Ta semaine en image</DrawerTitle>
            {image && (
              // eslint-disable-next-line @next/next/no-img-element -- dessinée sur l'appareil.
              <img
                src={image.url}
                alt={`${summary.label} : ${summary.title}`}
                className="mx-auto max-h-[50dvh] w-auto rounded-2xl shadow-soft"
              />
            )}
            <DrawerDescription className="text-base text-balance">
              Elle montre ce que tu vois ici : tes habitudes, ton humeur, ton énergie et ton
              sommeil. Jamais ton journal.
            </DrawerDescription>
            {image && (
              <SaveFileLink prepared={image}>
                {image.share ? "Enregistrer ou partager" : "Enregistrer l'image"}
              </SaveFileLink>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
