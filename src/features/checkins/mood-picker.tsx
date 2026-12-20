"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "cn";
import { motion } from "motion/react";
import { startTransition, useId, useOptimistic, type ComponentType } from "react";
import { toast } from "sonner";
import {
  ClearingIcon,
  CloudyIcon,
  RainbowIcon,
  RainIcon,
  StormIcon,
  SunIcon,
} from "@/components/bloom/icons";
import type { LocalDate } from "@/lib/dates";
import { spring } from "@/lib/motion";
import { setMood } from "./actions";
import { MOOD_IDS, MOODS, type MoodId } from "./moods";

const ICONS: Record<MoodId, ComponentType<{ className?: string }>> = {
  soleil: SunIcon,
  eclaircie: ClearingIcon,
  nuageux: CloudyIcon,
  pluie: RainIcon,
  orage: StormIcon,
  arc_en_ciel: RainbowIcon,
};

/** Un tap enregistre. Au clavier : les flèches. */
export function MoodPicker({
  date,
  mood,
  question,
}: {
  date: LocalDate;
  mood: MoodId | null;
  question: string;
}) {
  const titleId = useId();
  const [shown, setShown] = useOptimistic(mood);

  function choose(next: MoodId) {
    startTransition(async () => {
      setShown(next);
      const result = await setMood({ date, mood: next }).catch(() => null);
      // Sans succès, `shown` revient de lui-même à l'humeur enregistrée.
      if (!result?.ok) {
        toast.error(result?.error ?? "Pas de connexion pour le moment. Réessaie dans un instant.");
      }
    });
  }

  return (
    <div className="@container">
      <h2 id={titleId} className="type-section">
        Météo intérieure
      </h2>
      <p aria-live="polite" className="text-muted-foreground">
        {shown ? MOODS[shown].reply : question}
      </p>
      <RadioGroup
        aria-labelledby={titleId}
        value={shown}
        onValueChange={(next) => next !== null && choose(next)}
        className="mt-4 grid grid-cols-3 gap-2 @md:grid-cols-6"
      >
        {MOOD_IDS.map((id) => {
          const Icon = ICONS[id];
          const active = shown === id;
          return (
            <Radio.Root
              key={id}
              value={id}
              className={cn(
                "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-transparent text-xs font-medium text-muted-foreground transition-colors",
                active && "border-gold bg-gold/15 font-semibold text-foreground",
              )}
            >
              <motion.span
                data-alive={active || undefined}
                initial={false}
                animate={{ scale: active ? 1.12 : 1, opacity: shown && !active ? 0.5 : 1 }}
                transition={spring.ui}
                className="text-foreground"
              >
                <Icon className="size-8" />
              </motion.span>
              {MOODS[id].label}
            </Radio.Root>
          );
        })}
      </RadioGroup>
    </div>
  );
}
