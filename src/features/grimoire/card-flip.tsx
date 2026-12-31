"use client";

import { PenLineIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { ease, spring } from "@/lib/motion";
import { succeeds } from "@/lib/notify";
import { drawCard } from "./actions";
import { TURN_NEXT } from "./page-turn";

/** Au-delà, la carte se retourne même si son image n'est pas arrivée. */
const IMAGE_WAIT = 1200;

export type Draw = {
  key: string;
  title: string;
  question: string;
  href: string;
  /** Sa page de journal, la même à chaque fois. */
  journal: string;
  face: ReactNode;
};

/**
 * La carte du jour : de dos tant que `draw` est absent, puis retournée. Déjà tirée, elle s'affiche
 * de face sans animation. Animations réduites : la rotation est instantanée, la face apparaît en
 * fondu.
 */
export function CardFlip({ back, draw }: { back: ReactNode; draw: Draw | null }) {
  const [pending, startDraw] = useTransition();
  const [shown, setShown] = useState(draw?.key);
  /** Retournée sous les yeux de la personne : reflet, fondu du texte et focus. */
  const [flipped, setFlipped] = useState(false);
  const face = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const key = draw?.key;
  const open = key !== undefined && shown === key;

  // La carte attend son image : elle ne se retourne jamais sur un vide.
  useEffect(() => {
    if (!key) return;
    let waiting = true;
    const show = () => {
      if (waiting) setShown(key);
    };
    const image = face.current?.querySelector("img");
    void Promise.resolve(image?.decode?.()).then(show, show);
    const late = setTimeout(show, IMAGE_WAIT);
    return () => {
      waiting = false;
      clearTimeout(late);
    };
  }, [key]);

  // Le bouton vient de disparaître : la lecture reprend au nom de la carte.
  useEffect(() => {
    if (open && flipped) title.current?.focus({ preventScroll: true });
  }, [open, flipped]);

  function reveal() {
    if (pending) return;
    startDraw(async () => {
      if (await succeeds(drawCard({}))) setFlipped(true);
    });
  }

  const busy = pending || (draw !== null && !open);
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
      <div className="relative aspect-5/9 w-36 shrink-0 perspective-distant lg:w-48">
        <motion.div
          aria-hidden="true"
          className="size-full transform-3d"
          initial={false}
          animate={{ rotateY: open ? 180 : 0, scale: busy ? 1.04 : 1 }}
          transition={spring.gentle}
        >
          <div className="absolute inset-0 backface-hidden">{back}</div>
          <motion.div
            ref={face}
            className="absolute inset-0 rotate-y-180 overflow-hidden rounded-2xl backface-hidden"
            initial={false}
            animate={{ opacity: open ? 1 : 0 }}
            transition={{ duration: 0.25, ease: ease.soft }}
          >
            {draw?.face}
            {open && flipped && (
              <motion.span
                className="absolute inset-y-0 left-0 w-2/3 bg-linear-to-r from-transparent via-foreground/40 to-transparent"
                initial={{ x: "-160%", skewX: -14 }}
                animate={{ x: "260%", skewX: -14 }}
                transition={{ duration: 0.9, delay: 0.35, ease: ease.soft }}
              />
            )}
          </motion.div>
        </motion.div>
        {!open && (
          <button
            type="button"
            aria-label="Retourner ma carte du jour"
            aria-disabled={busy}
            onClick={reveal}
            className="absolute inset-0 cursor-pointer rounded-2xl"
          />
        )}
      </div>
      <motion.div
        key={open ? key : "back"}
        initial={flipped ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.32, delay: flipped ? 0.2 : 0, ease: ease.soft }}
        className="flex min-h-52 flex-col items-center justify-center text-center sm:items-start sm:text-left"
      >
        <p className="type-overline text-gold">{open ? "Ta carte du jour" : "Carte mystère"}</p>
        <h3 ref={title} tabIndex={-1} className="mt-1 type-section text-balance outline-none">
          {open ? draw?.title : "Touche la carte pour la révéler"}
        </h3>
        {open && draw ? (
          <>
            <p className="mt-2 max-w-96 font-display text-lg text-balance italic">
              {draw.question}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                href={draw.href}
                transitionTypes={TURN_NEXT}
                className={buttonVariants({ size: "lg", className: "px-6" })}
              >
                Lire ma carte
              </Link>
              <Link
                href={draw.journal}
                aria-label="Écrire sur cette carte"
                className={buttonVariants({ variant: "outline", size: "lg", className: "px-5" })}
              >
                <PenLineIcon data-icon="inline-start" />
                Écrire
              </Link>
            </div>
          </>
        ) : (
          <p className="mt-2 max-w-72 text-balance text-muted-foreground">
            Un message doux pour éclairer ta journée. Elle reste avec toi jusqu&apos;à demain.
          </p>
        )}
      </motion.div>
    </div>
  );
}
