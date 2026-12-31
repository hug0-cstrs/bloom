"use client";

import { cn } from "cn";
import { XIcon } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Ambience } from "@/components/bloom/ambience";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";
import { Button } from "@/components/ui/button";
import { fadeUp } from "@/lib/motion";

/** Garde l'écran allumé pendant la lecture, là où le navigateur le permet. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    async function request() {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (cancelled) await next.release();
        else lock = next;
      } catch {
        // Refusé (économie d'énergie) : la lecture continue, l'écran pourra s'éteindre.
      }
    }
    void request();
    // Le verrou tombe quand l'app passe en arrière-plan : il est repris au retour.
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

/**
 * Une nouvelle étape est annoncée : le focus va sur son titre, dès qu'il apparaît.
 * `headingRef` est stable : React ne l'appelle qu'au montage du titre, pas à chaque rendu.
 */
export function useStepFocus() {
  const moved = useRef(false);
  const headingRef = useCallback((title: HTMLHeadingElement | null) => {
    if (title && moved.current) title.focus();
  }, []);
  const markMoved = useCallback(() => {
    moved.current = true;
  }, []);
  return { headingRef, markMoved };
}

/** Revient d'où l'on vient, ou à `fallback` si l'écran a été ouvert directement. */
export function useClose(fallback: string) {
  const router = useRouter();
  return () => {
    if (window.history.length > 1) router.back();
    else router.push(fallback);
  };
}

/** Cadre plein écran d'une lecture étape par étape : fermer, nom, avancée en points. */
export function PlayerFrame({
  name,
  index,
  count,
  closeLabel,
  onClose,
  action,
  children,
}: {
  name: string;
  /** Étape affichée, à partir de 0. Égale à `count` sur l'écran de fin. */
  index: number;
  count: number;
  closeLabel: string;
  onClose: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-safe-4 pb-safe-6">
      {/* Un seul calque : la flamme du minuteur est l'autre boucle. Sous les points d'avancée, où
          une lueur passerait pour une étape. */}
      <Ambience
        layers={1}
        className="inset-x-0 top-[calc(env(safe-area-inset-top)+7rem)] h-[50dvh]"
      />
      <header className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-2">
        <Button
          variant="secondary"
          size="icon"
          aria-label={closeLabel}
          onClick={onClose}
          className="bg-glass shadow-soft backdrop-blur-xl"
        >
          <XIcon />
        </Button>
        <h1 className="line-clamp-2 text-center type-overline text-balance wrap-break-word">
          {name}
        </h1>
        <div className="flex items-center justify-end">
          {index < count && (
            <p className="text-sm font-semibold tabular-nums">
              <span aria-hidden="true">
                {index + 1}/{count}
              </span>
              <span className="sr-only">
                Étape {index + 1} sur {count}
              </span>
            </p>
          )}
          {action}
        </div>
      </header>

      <ol aria-hidden="true" className="mt-3 flex flex-wrap justify-center gap-1.5">
        {Array.from({ length: count }, (_, dot) => (
          <li
            key={dot}
            className={cn(
              "h-2 rounded-full",
              dot === index ? "w-6 bg-gold" : "w-2",
              dot < index ? "bg-gold/60" : dot > index && "bg-foreground/20",
            )}
          />
        ))}
      </ol>

      {children}
    </div>
  );
}

/** Écran de fin. `children` : ce qu'on peut faire ensuite. */
export function PlayerEnd({
  illustration,
  title,
  farewell,
  headingRef,
  children,
}: {
  illustration: IllustrationName;
  title: string;
  farewell: string;
  headingRef: (title: HTMLHeadingElement | null) => void;
  children: ReactNode;
}) {
  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      className="flex flex-1 flex-col items-center justify-center gap-6 py-6 text-center"
    >
      <Illustration
        name={illustration}
        priority
        sizes="192px"
        className="size-48 rounded-full object-cover shadow-soft"
      />
      <div className="space-y-2">
        <h2 ref={headingRef} tabIndex={-1} className="type-title outline-none">
          {title}
        </h2>
        <p className="text-balance text-muted-foreground">{farewell}</p>
      </div>
      <div className="w-full space-y-3">{children}</div>
    </motion.div>
  );
}
