"use client";

import { MoonIcon, PlusSquareIcon, ShareIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Illustration } from "@/components/bloom/illustration";
import { HEADER_FADE } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";
import { getPushSupport } from "@/lib/push/client";
import {
  INSTALL_STEPS,
  installFlavor,
  installGuideAllowed,
  installSnoozed,
  readFlag,
  STORAGE,
  writeFlag,
  type InstallFlavor,
} from "./device";
import {
  OnboardingDescription,
  OnboardingScreen,
  OnboardingTitle,
  StepDots,
} from "./onboarding-screen";
import { notify, subscribe } from "./store";

const STEP_STYLES = [
  { icon: ShareIcon, tile: "bg-sky" },
  { icon: PlusSquareIcon, tile: "bg-lavender" },
  { icon: MoonIcon, tile: "bg-gold/40" },
] as const;

/** Variante du guide à montrer sur cet appareil, ou rien. */
function guideSnapshot(): InstallFlavor | null {
  if (getPushSupport() !== "needs-install") return null;
  if (!installGuideAllowed(window.location.pathname)) return null;
  if (installSnoozed(readFlag(STORAGE.installDismissedAt))) return null;
  return installFlavor(navigator.userAgent);
}

/**
 * Sur iPhone, hors app installée : comment mettre Bloom sur l'écran d'accueil.
 * Seulement après le montage (l'appareil n'est connu que du navigateur) ; « Passer »
 * le cache 3 jours.
 */
export function InstallGuide() {
  // L'appareil n'est connu que du navigateur : rien au rendu serveur.
  const flavor = useSyncExternalStore(subscribe, guideSnapshot, () => null);

  function close() {
    writeFlag(STORAGE.installDismissedAt, String(Date.now()));
    notify();
  }

  const steps = INSTALL_STEPS[flavor ?? "safari"];

  return (
    <OnboardingScreen open={flavor !== null} onClose={close}>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-2 rounded-full bg-glass px-4 py-2.5 type-overline shadow-soft backdrop-blur-xl">
          <MoonIcon aria-hidden="true" className="size-4" />
          Bloom
        </span>
        <Button variant="secondary" size="lg" className="rounded-full shadow-soft" onClick={close}>
          Passer
        </Button>
      </div>

      <div className={`-mx-5 mt-6 ${HEADER_FADE}`}>
        <Illustration name="porte-onboarding" priority className="max-h-[42dvh] object-cover" />
      </div>

      <div className="relative -mt-16 space-y-2 text-center">
        <OnboardingTitle className="type-display text-balance">
          Bienvenue dans ton univers
        </OnboardingTitle>
        <OnboardingDescription className="mx-auto max-w-xs text-balance text-muted-foreground">
          Installe Bloom sur ton iPhone pour retrouver tes rituels en un geste, même hors ligne.
        </OnboardingDescription>
      </div>

      <ol className="mt-6 divide-y divide-border/60 rounded-3xl bg-card p-2 text-card-foreground shadow-soft">
        {steps.map((step, index) => {
          const { icon: Icon, tile } = STEP_STYLES[index]!;
          return (
            <li key={step.title} className="flex items-center gap-4 p-3">
              <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tile}`}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">
                  {index + 1}. {step.title}
                </span>
                <span className="block text-sm text-muted-foreground">{step.detail}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-auto pt-6">
        <StepDots current={0} total={2} />
      </div>
    </OnboardingScreen>
  );
}
