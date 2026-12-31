"use client";

import { cn } from "cn";
import { PauseIcon, PencilIcon, PlayIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { CandleTimer } from "@/components/bloom/candle-timer";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
import {
  PlayerEnd,
  PlayerFrame,
  useClose,
  useStepFocus,
  useWakeLock,
} from "@/components/bloom/player";
import { Button, buttonVariants } from "@/components/ui/button";
import type { LocalDate } from "@/lib/dates";
import { fadeUp } from "@/lib/motion";
import { reportFailure } from "@/lib/notify";
import { setRoutineProgress } from "./actions";
import {
  FAREWELLS,
  formatCountdown,
  formatMinutes,
  MOMENT_ILLUSTRATIONS,
  pauseTimer,
  remainingMs,
  resumeTimer,
  startTimer,
  type StepTimer,
} from "./logic";
import type { RoutinePlay } from "./queries";
import type { StepGuide } from "./schemas";

/** Minuteur gardé sur l'appareil : fermer l'app ou la mettre en veille ne le remet pas à zéro. */
type SavedTimer = StepTimer & { date: LocalDate; index: number };

const timerKey = (routineId: string) => `bloom-timer:${routineId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function writeTimer(routineId: string, saved: SavedTimer | null) {
  if (saved) localStorage.setItem(timerKey(routineId), JSON.stringify(saved));
  else localStorage.removeItem(timerKey(routineId));
  listeners.forEach((listener) => listener());
}

const readTimer = (routineId: string) => localStorage.getItem(timerKey(routineId));

/** Le minuteur gardé, s'il est bien celui de cette étape. */
function parseTimer(raw: string | null, date: LocalDate, index: number): StepTimer | null {
  try {
    const saved = JSON.parse(raw ?? "null") as SavedTimer | null;
    return saved?.date === date && saved.index === index
      ? { endsAt: saved.endsAt, left: saved.left }
      : null;
  } catch {
    return null;
  }
}

/** Minuteur de l'étape affichée, lu sur l'appareil. Toujours vide au rendu serveur. */
function useStepTimer(routineId: string, date: LocalDate, index: number): StepTimer | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => readTimer(routineId),
    () => null,
  );
  return parseTimer(raw, date, index);
}

export function RoutinePlayer({
  routine,
  date,
  guides = {},
}: {
  routine: RoutinePlay;
  date: LocalDate;
  /** Ce que montrent les étapes guidées, préparé par le serveur. */
  guides?: Partial<Record<StepGuide, ReactNode>>;
}) {
  const { id, name, moment, steps } = routine;
  const [index, setIndex] = useState(routine.done);
  const [now, setNow] = useState(() => Date.now());
  // Envois l'un après l'autre : une réponse en retard n'écrase jamais une progression plus récente.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const finished = index >= steps.length;
  const step = steps[index];
  const guide = step?.opens ? guides[step.opens] : undefined;
  const timer = useStepTimer(id, date, index);
  useWakeLock(!finished);
  const { headingRef, markMoved } = useStepFocus();
  const close = useClose("/routines");

  // Une étape chronométrée lance son minuteur à l'ouverture, sauf s'il tourne déjà. Relu sur
  // l'appareil : au rechargement de la page, le premier rendu ne connaît pas encore `timer`.
  const minutes = step?.durationMinutes ?? null;
  useEffect(() => {
    if (!minutes) writeTimer(id, null);
    else if (!parseTimer(readTimer(id), date, index))
      writeTimer(id, { ...startTimer(minutes, Date.now()), date, index });
  }, [id, date, index, minutes]);

  const running = timer?.endsAt != null && remainingMs(timer, now) > 0;
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const interval = setInterval(tick, 250);
    // Au réveil, l'heure est relue tout de suite.
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running]);

  function goTo(next: number) {
    markMoved();
    setIndex(next);
    const saved = queue.current.then(() =>
      setRoutineProgress({ routineId: id, date, stepsDone: next }).catch(() => null),
    );
    queue.current = saved;
    void saved.then((result) => {
      if (!result?.ok) reportFailure(result);
    });
  }

  const left = timer ? remainingMs(timer, now) : 0;
  const elapsed = timer !== null && left === 0;

  return (
    <PlayerFrame
      name={name}
      index={index}
      count={steps.length}
      closeLabel="Fermer la routine"
      onClose={close}
      action={
        <Link
          href={`/routines/${id}`}
          aria-label="Modifier la routine"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <PencilIcon className="size-4.5" />
        </Link>
      }
    >
      {finished ? (
        <PlayerEnd
          illustration={MOMENT_ILLUSTRATIONS[moment]}
          title="Routine accomplie"
          farewell={FAREWELLS[moment]}
          headingRef={headingRef}
        >
          <Link href="/" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
            Revenir à aujourd&apos;hui
          </Link>
          <Button variant="ghost" size="lg" onClick={() => goTo(0)} className="w-full">
            Recommencer
          </Button>
        </PlayerEnd>
      ) : (
        <>
          <div
            className={cn(
              "flex flex-col items-center justify-center",
              guide ? "gap-4 py-4" : "flex-1 gap-6 py-6",
            )}
          >
            {timer && (
              <div className="flex min-h-11 items-center gap-1 rounded-full bg-glass py-0.5 pr-0.5 pl-4 shadow-soft backdrop-blur-xl">
                <p className="text-sm font-semibold tabular-nums">
                  {elapsed ? "Temps écoulé" : `${formatCountdown(left)} restant`}
                </p>
                {elapsed ? (
                  <span className="w-3" />
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={timer.endsAt === null ? "Reprendre le minuteur" : "Mettre en pause"}
                    onClick={() => {
                      const current = Date.now();
                      setNow(current);
                      const next =
                        timer.endsAt === null
                          ? resumeTimer(timer, current)
                          : pauseTimer(timer, current);
                      writeTimer(id, { ...next, date, index });
                    }}
                  >
                    {timer.endsAt === null ? <PlayIcon /> : <PauseIcon />}
                  </Button>
                )}
              </div>
            )}
            <p aria-live="polite" className="sr-only">
              {elapsed && step ? `Temps écoulé pour ${step.title}.` : ""}
            </p>
            {minutes ? (
              <CandleTimer
                // Une bougie neuve par étape : la précédente ne remonte pas.
                key={index}
                left={timer ? left / (minutes * 60_000) : 1}
                burning={running}
                className={cn("animate-in duration-300 fade-in", guide ? "h-28" : "h-56")}
              />
            ) : (
              <Illustration
                name={MOMENT_ILLUSTRATIONS[moment]}
                priority
                sizes="224px"
                className={cn(
                  "rounded-full object-cover shadow-soft",
                  guide ? "size-28" : "size-56",
                )}
              />
            )}
          </div>

          {step && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={index}
                variants={fadeUp}
                initial="hidden"
                animate="show"
                exit="hidden"
              >
                <BloomCard className="text-center">
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                    <h2
                      ref={headingRef}
                      tabIndex={-1}
                      className="font-display text-2xl wrap-break-word outline-none"
                    >
                      {step.title}
                    </h2>
                    {step.durationMinutes && (
                      <span className="rounded-full bg-lavender px-2.5 py-0.5 text-sm font-semibold">
                        {formatMinutes(step.durationMinutes)}
                      </span>
                    )}
                  </div>
                  {step.description && (
                    <p className="mt-2 text-muted-foreground">{step.description}</p>
                  )}
                  {elapsed && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Prends ton temps, puis passe à la suite.
                    </p>
                  )}
                  {guide && <div className="mt-4 text-left">{guide}</div>}
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <Button variant="secondary" size="lg" onClick={() => goTo(index + 1)}>
                      Passer
                    </Button>
                    <Button size="lg" onClick={() => goTo(index + 1)}>
                      Terminé
                    </Button>
                  </div>
                </BloomCard>
              </motion.div>
            </AnimatePresence>
          )}
        </>
      )}
    </PlayerFrame>
  );
}
