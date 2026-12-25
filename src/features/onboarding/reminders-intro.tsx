"use client";

import { DropletIcon, SparklesIcon, SunIcon, XIcon } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Illustration } from "@/components/bloom/illustration";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { createStarterReminders, listStarterReminders } from "@/features/reminders/actions";
import type { StarterKey, StarterReminder } from "@/features/reminders/schemas";
import { OFFLINE } from "@/lib/notify";
import {
  enablePushNotifications,
  getPushState,
  isInstalledApp,
  sendTestNotification,
} from "@/lib/push/client";
import { readFlag, STORAGE, writeFlag } from "./device";
import {
  OnboardingDescription,
  OnboardingScreen,
  OnboardingTitle,
  StepDots,
} from "./onboarding-screen";
import { closeRemindersIntro, notify, remindersIntroOpen, subscribe } from "./store";

const STARTER_STYLES: Record<StarterKey, { icon: typeof SunIcon; tile: string }> = {
  morning: { icon: SunIcon, tile: "bg-gold/40" },
  water: { icon: DropletIcon, tile: "bg-sky" },
};

type Phase = "ask" | "working" | "done" | "denied";

/**
 * « Rappels doux », dans l'app installée : à la première ouverture, puis depuis la carte
 * d'Aujourd'hui. La permission est demandée dans le clic, avant toute autre attente (iOS).
 */
export function RemindersIntro() {
  const requested = useSyncExternalStore(subscribe, remindersIntroOpen, () => false);
  const [auto, setAuto] = useState(false);
  const open = requested || auto;

  // Première ouverture de l'app installée : l'écran vient tout seul, une fois.
  useEffect(() => {
    if (!isInstalledApp() || readFlag(STORAGE.remindersIntroSeen)) return;
    let active = true;
    void getPushState().then((state) => {
      if (active && state === "available") setAuto(true);
    });
    return () => {
      active = false;
    };
  }, []);

  function close() {
    writeFlag(STORAGE.remindersIntroSeen, "1");
    setAuto(false);
    closeRemindersIntro();
    notify();
  }

  return (
    <OnboardingScreen open={open} onClose={close}>
      {open && <IntroContent onClose={close} />}
    </OnboardingScreen>
  );
}

function IntroContent({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("ask");
  const [starters, setStarters] = useState<StarterReminder[] | null>(null);
  const [off, setOff] = useState<ReadonlySet<StarterKey>>(new Set());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listStarterReminders({}).then((result) => {
      if (active) setStarters(result.ok ? result.data : []);
    });
    return () => {
      active = false;
    };
  }, []);

  async function activate() {
    setError(null);
    setPhase("working");
    // En premier : iOS n'accorde la demande que dans le geste de l'utilisatrice.
    const activation = await enablePushNotifications();
    if (activation === "denied" || activation === "unsupported") return setPhase("denied");
    if (activation === "failed") {
      setPhase("ask");
      return setError("Tes rappels n'ont pas pu s'activer. Réessaie dans un instant.");
    }
    const keys = (starters ?? []).map((s) => s.key).filter((key) => !off.has(key));
    if (keys.length > 0) {
      const result = await createStarterReminders({ keys }).catch(() => null);
      if (!result?.ok) {
        setError(
          "Les notifications sont prêtes, mais tes rappels n'ont pas pu être créés. Ajoute-les depuis ta routine ou ton habitude.",
        );
      }
    }
    setPhase("done");
  }

  if (phase === "done") return <Done onClose={onClose} note={error} />;
  if (phase === "denied") return <Denied onClose={onClose} />;

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="secondary"
          size="icon-lg"
          className="rounded-full shadow-soft"
          aria-label="Plus tard"
          onClick={onClose}
        >
          <XIcon />
        </Button>
        <span className="type-overline">Rappels doux</span>
      </div>

      <div className="mt-6 overflow-hidden rounded-4xl shadow-soft">
        <Illustration name="rappels-bougie-cloche" priority />
      </div>

      <div className="mt-6 space-y-2 text-center">
        <OnboardingTitle className="type-title text-balance">
          Veux-tu que Bloom te rappelle tes rituels ?
        </OnboardingTitle>
        <OnboardingDescription className="text-balance text-muted-foreground">
          Reçois des murmures discrets au bon moment de la journée, sans jamais te sentir pressée.
          Tu pourras les ajuster à tout moment.
        </OnboardingDescription>
      </div>

      {starters === null ? (
        <div className="mt-6 space-y-2 rounded-3xl bg-card p-2 shadow-soft" aria-hidden="true">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : starters.length > 0 ? (
        <ul className="mt-6 divide-y divide-border/60 rounded-3xl bg-card p-2 text-card-foreground shadow-soft">
          {starters.map((starter) => {
            const { icon: Icon, tile } = STARTER_STYLES[starter.key];
            const id = `starter-${starter.key}`;
            return (
              <li key={starter.key} className="flex items-center gap-4 p-3">
                <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tile}`}>
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span id={id} className="block truncate font-semibold">
                    {starter.name}
                  </span>
                  <span id={`${id}-detail`} className="block text-sm text-muted-foreground">
                    {starter.detail}
                  </span>
                </span>
                <Switch
                  aria-labelledby={id}
                  aria-describedby={`${id}-detail`}
                  checked={!off.has(starter.key)}
                  disabled={phase === "working"}
                  onCheckedChange={(checked) =>
                    setOff((current) => {
                      const next = new Set(current);
                      if (checked) next.delete(starter.key);
                      else next.add(starter.key);
                      return next;
                    })
                  }
                />
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="mt-auto space-y-4 pt-8">
        <StepDots current={1} total={2} />
        {error && (
          <p role="alert" className="text-center text-sm text-destructive">
            {error}
          </p>
        )}
        <Button
          size="lg"
          className="h-14 w-full rounded-full bg-gold text-base text-gold-foreground shadow-float hover:bg-gold/90"
          disabled={phase === "working"}
          onClick={activate}
        >
          {phase === "working" ? "Un instant…" : "Activer mes rappels"}
          <SparklesIcon aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="lg" className="w-full" onClick={onClose}>
          Plus tard
        </Button>
      </div>
    </>
  );
}

function Done({ onClose, note }: { onClose: () => void; note: string | null }) {
  const [test, setTest] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function sendTest() {
    setTest("sending");
    setTest(navigator.onLine && (await sendTestNotification()) ? "sent" : "failed");
  }

  return (
    <div className="my-auto space-y-6 py-10 text-center">
      <div className="mx-auto grid size-20 place-items-center rounded-full bg-gold/30">
        <SparklesIcon aria-hidden="true" className="size-8" />
      </div>
      <div className="space-y-2">
        <OnboardingTitle className="type-title">C&apos;est prêt</OnboardingTitle>
        <OnboardingDescription className="text-balance text-muted-foreground">
          Tes rappels arriveront sur cet iPhone, même quand Bloom est fermée.
        </OnboardingDescription>
      </div>
      {note && (
        <p role="alert" className="text-sm text-destructive">
          {note}
        </p>
      )}
      <p aria-live="polite" className="min-h-5 text-sm text-muted-foreground">
        {test === "sent" && "Essai envoyé : il arrive dans quelques secondes."}
        {test === "failed" &&
          (navigator.onLine ? "L'essai n'est pas parti. Réessaie dans un instant." : OFFLINE)}
      </p>
      <div className="space-y-3">
        <Button
          variant="secondary"
          size="lg"
          className="w-full rounded-full"
          disabled={test === "sending"}
          onClick={sendTest}
        >
          {test === "sending" ? "Envoi…" : "Envoyer un essai"}
        </Button>
        <Button size="lg" className="w-full rounded-full" onClick={onClose}>
          Continuer
        </Button>
      </div>
    </div>
  );
}

function Denied({ onClose }: { onClose: () => void }) {
  return (
    <div className="my-auto space-y-6 py-10 text-center">
      <div className="mx-auto w-44">
        <Illustration name="bougie-eteinte" sizes="176px" className="rounded-3xl" />
      </div>
      <div className="space-y-2">
        <OnboardingTitle className="type-title">Pas de souci</OnboardingTitle>
        <OnboardingDescription className="text-balance text-muted-foreground">
          Bloom ne t&apos;enverra rien. Si tu changes d&apos;avis, ouvre Réglages › Notifications ›
          Bloom et autorise les notifications.
        </OnboardingDescription>
      </div>
      <Button size="lg" className="w-full rounded-full" onClick={onClose}>
        Continuer
      </Button>
    </div>
  );
}
