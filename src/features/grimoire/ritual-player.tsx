"use client";

import { cn } from "cn";
import { PenLineIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";
import {
  PlayerEnd,
  PlayerFrame,
  useClose,
  useStepFocus,
  useWakeLock,
} from "@/components/bloom/player";
import { Button } from "@/components/ui/button";
import type { EntryType } from "@/features/journal/entry-types";
import { newEntryPath } from "@/features/journal/logic";
import { fadeUp } from "@/lib/motion";

export type RitualPlay = {
  title: string;
  /** La fiche, où l'on revient en fermant. */
  href: string;
  illustration: IllustrationName;
  steps: string[];
  farewell: string;
  journal: EntryType;
};

/** Joue un rituel du grimoire. Rien n'est enregistré : c'est un moment, pas un suivi. */
export function RitualPlayer({ ritual }: { ritual: RitualPlay }) {
  const { title, href, illustration, steps, farewell, journal } = ritual;
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const { headingRef, markMoved } = useStepFocus();
  const close = useClose(href);
  const finished = index >= steps.length;
  useWakeLock(!finished);

  function goTo(next: number) {
    markMoved();
    setIndex(next);
  }

  return (
    <PlayerFrame
      name={title}
      index={index}
      count={steps.length}
      closeLabel="Fermer le rituel"
      onClose={close}
    >
      {finished ? (
        <PlayerEnd
          illustration={illustration}
          title="Rituel accompli"
          farewell={farewell}
          headingRef={headingRef}
        >
          {/* Remplace le lecteur : revenir en arrière mène à la fiche, pas au rituel terminé. */}
          <Button
            size="lg"
            className="w-full"
            onClick={() => router.replace(newEntryPath(journal))}
          >
            <PenLineIcon data-icon="inline-start" />
            Écrire dans mon journal
          </Button>
          <Button variant="ghost" size="lg" className="w-full" onClick={close}>
            Revenir à la fiche
          </Button>
        </PlayerEnd>
      ) : (
        <>
          <div className="flex flex-1 items-center justify-center py-6">
            <Illustration
              name={illustration}
              priority
              sizes="224px"
              className="size-56 rounded-full object-cover shadow-soft"
            />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={index} variants={fadeUp} initial="hidden" animate="show" exit="hidden">
              <BloomCard className="text-center">
                <h2
                  ref={headingRef}
                  tabIndex={-1}
                  className="font-display text-xl/8 text-balance outline-none"
                >
                  {steps[index]}
                </h2>
                <div className={cn("mt-6 grid gap-3", index > 0 && "grid-cols-2")}>
                  {index > 0 && (
                    <Button variant="secondary" size="lg" onClick={() => goTo(index - 1)}>
                      Précédent
                    </Button>
                  )}
                  <Button size="lg" onClick={() => goTo(index + 1)}>
                    {index === steps.length - 1 ? "Terminé" : "Suivant"}
                  </Button>
                </div>
              </BloomCard>
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </PlayerFrame>
  );
}
