"use client";

import { cn } from "cn";
import { PauseIcon, PencilIcon, PlayIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { BloomCard } from "@/components/bloom/card";
import { Illustration } from "@/components/bloom/illustration";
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

/** Minuteur de l'étape affichée, lu sur l'appareil. Toujours vide au rendu serveur. */
function useStepTimer(routineId: string, date: LocalDate, index: number): StepTimer | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(timerKey(routineId)),
    () => null,
  );
  try {
    const saved = JSON.parse(raw ?? "null") as SavedTimer | null;
    return saved?.date === date && saved.index === index
      ? { endsAt: saved.endsAt, left: saved.left }
      : null;
  } catch {
    return null;
  }
}

/** Garde l'écran allumé pendant la routine, là où le navigateur le permet. */
function useWakeLock(active: boolean) {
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
        // Refusé (économie d'énergie) : la routine continue, l'écran pourra s'éteindre.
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
  const router = useRouter();
  const [index, setIndex] = useState(routine.done);
  const [now, setNow] = useState(() => Date.now());
  const moved = useRef(false);
  // Envois l'un après l'autre : une réponse en retard n'écrase jamais une progression plus récente.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const finished = index >= steps.length;
  const step = steps[index];
  const guide = step?.opens ? guides[step.opens] : undefined;
  const timer = useStepTimer(id, date, index);
  useWakeLock(!finished);

  // Une étape chronométrée lance son minuteur à l'ouverture, sauf s'il tourne déjà.
  const minutes = step?.durationMinutes ?? null;
  const hasTimer = timer !== null;
  useEffect(() => {
    if (minutes && !hasTimer) writeTimer(id, { ...startTimer(minutes, Date.now()), date, index });
    if (!minutes) writeTimer(id, null);
  }, [id, date, index, minutes, hasTimer]);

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

  // Une nouvelle étape est annoncée : le focus va sur son titre, dès qu'il apparaît.
  // Fonction stable : React ne l'appelle qu'au montage du titre, pas à chaque seconde du minuteur.
  const focusOnMount = useCallback((title: HTMLHeadingElement | null) => {
    if (title && moved.current) title.focus();
  }, []);

  function goTo(next: number) {
    moved.current = true;
    setIndex(next);
    const saved = queue.current.then(() =>
      setRoutineProgress({ routineId: id, date, stepsDone: next }).catch(() => null),
    );
    queue.current = saved;
    void saved.then((result) => {
      if (!result?.ok) reportFailure(result);
    });
  }

  function close() {
    if (window.history.length > 1) router.back();
    else router.push("/routines");
  }

  const left = timer ? remainingMs(timer, now) : 0;
  const elapsed = timer !== null && left === 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-safe-4 pb-safe-6">
      <header className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-2">
        <Button
          variant="secondary"
          size="icon"
          aria-label="Fermer la routine"
          onClick={close}
          className="bg-glass shadow-soft backdrop-blur-xl"
        >
          <XIcon />
        </Button>
        <h1 className="truncate text-center type-overline">{name}</h1>
        <div className="flex items-center justify-end">
          {!finished && (
            <p className="text-sm font-semibold tabular-nums">
              <span aria-hidden="true">
                {index + 1}/{steps.length}
              </span>
              <span className="sr-only">
                Étape {index + 1} sur {steps.length}
              </span>
            </p>
          )}
          <Link
            href={`/routines/${id}`}
            aria-label="Modifier la routine"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
          >
            <PencilIcon className="size-4.5" />
          </Link>
        </div>
      </header>

      <ol aria-hidden="true" className="mt-3 flex flex-wrap justify-center gap-1.5">
        {steps.map((_, dot) => (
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

      {finished ? (
        <Finished routine={routine} onRestart={() => goTo(0)} headingRef={focusOnMount} />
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
            <Illustration
              name={MOMENT_ILLUSTRATIONS[moment]}
              priority
              sizes="224px"
              className={cn("rounded-full object-cover shadow-soft", guide ? "size-28" : "size-56")}
            />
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
                      ref={focusOnMount}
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
    </div>
  );
}

function Finished({
  routine,
  onRestart,
  headingRef,
}: {
  routine: RoutinePlay;
  onRestart: () => void;
  headingRef: (title: HTMLHeadingElement | null) => void;
}) {
  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      className="flex flex-1 flex-col items-center justify-center gap-6 py-6 text-center"
    >
      <Illustration
        name={MOMENT_ILLUSTRATIONS[routine.moment]}
        priority
        sizes="192px"
        className="size-48 rounded-full object-cover shadow-soft"
      />
      <div className="space-y-2">
        <h2 ref={headingRef} tabIndex={-1} className="type-title outline-none">
          Routine accomplie
        </h2>
        <p className="text-muted-foreground">{FAREWELLS[routine.moment]}</p>
      </div>
      <div className="w-full space-y-3">
        <Link href="/" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Revenir à aujourd&apos;hui
        </Link>
        <Button variant="ghost" size="lg" onClick={onRestart} className="w-full">
          Recommencer
        </Button>
      </div>
    </motion.div>
  );
}
