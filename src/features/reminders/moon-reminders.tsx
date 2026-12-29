"use client";

import { useId, useRef, useState } from "react";
import { PICKER } from "@/components/bloom/choice";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { reportFailure } from "@/lib/notify";
import { saveMoonReminders } from "./actions";
import type { LunarPhase, MoonReminders as Choice } from "./schemas";

export type NextMoon = { phase: LunarPhase; name: string; label: string };

/** Deux interrupteurs et une heure commune. Chaque geste s'enregistre, et s'annule s'il échoue. */
export function MoonReminders({ initial, moons }: { initial: Choice; moons: NextMoon[] }) {
  const id = useId();
  const [choice, setChoice] = useState(initial);
  // Ce que montre le champ, même vide pendant la saisie. L'heure enregistrée est dans `choice`.
  const [time, setTime] = useState(initial.time);
  const saved = useRef(initial);

  async function save(next: Choice) {
    setChoice(next);
    const result = await saveMoonReminders(next).catch(() => null);
    if (result?.ok) {
      saved.current = next;
      return;
    }
    reportFailure(result);
    setChoice(saved.current);
    setTime(saved.current.time);
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {moons.map(({ phase, name, label }) => (
          <li key={phase} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <MoonPhase
              still
              illumination={phase === "full" ? 1 : 0}
              waxing
              className="size-7 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p id={`${id}-${phase}`}>{name}</p>
              <p id={`${id}-${phase}-date`} className="text-sm text-muted-foreground">
                Prochaine : {label}
              </p>
            </div>
            <Switch
              checked={choice.phases.includes(phase)}
              onCheckedChange={(on) =>
                save({
                  ...choice,
                  phases: on
                    ? [...choice.phases, phase]
                    : choice.phases.filter((other) => other !== phase),
                })
              }
              aria-labelledby={`${id}-${phase}`}
              aria-describedby={`${id}-${phase}-date`}
            />
          </li>
        ))}
      </ul>
      {choice.phases.length > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
          <Label htmlFor={`${id}-time`}>Heure du murmure</Label>
          <Input
            id={`${id}-time`}
            type="time"
            value={time}
            onChange={(event) => {
              setTime(event.target.value);
              if (event.target.value) void save({ ...choice, time: event.target.value });
            }}
            onBlur={() => setTime(choice.time)}
            className={`${PICKER} w-32`}
          />
        </div>
      )}
    </>
  );
}
