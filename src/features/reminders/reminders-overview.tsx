"use client";

import { cn } from "cn";
import { useEffect, useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { reopenInstallGuide } from "@/features/onboarding/store";
import { reportFailure } from "@/lib/notify";
import {
  enablePushNotifications,
  getPushState,
  sendTestNotification,
  type PushState,
} from "@/lib/push/client";
import { setReminderEnabled } from "./actions";
import { describeSchedule } from "./logic";
import { useReminderSheet, type SheetReminder } from "./reminder-sheet";

const DEVICE_TEXT: Record<PushState, { title: string; text: string }> = {
  enabled: {
    title: "Activés sur cet appareil",
    text: "Tes rappels arrivent ici, même quand Bloom est fermée.",
  },
  available: {
    title: "Pas encore activés ici",
    text: "Active-les pour recevoir tes rappels sur cet appareil.",
  },
  denied: {
    title: "En pause sur cet appareil",
    text: "Pour les recevoir, ouvre Réglages › Notifications › Bloom et autorise les notifications.",
  },
  "needs-install": {
    title: "Installe Bloom d'abord",
    text: "Sur iPhone, les rappels n'arrivent que dans l'app ouverte depuis ton écran d'accueil.",
  },
  unsupported: {
    title: "Pas de notifications ici",
    text: "Ce navigateur ne sait pas en recevoir. Tes rappels arrivent sur tes autres appareils.",
  },
};

/** État des notifications sur l'appareil en main, avec l'action qui va avec. */
export function DeviceNotifications() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void getPushState().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  async function activate() {
    setBusy(true);
    setMessage("");
    // Demandée dans le clic, avant toute autre attente : iOS l'exige.
    const result = await enablePushNotifications();
    setBusy(false);
    if (result === "enabled") setState("enabled");
    else if (result === "denied") setState("denied");
    else if (result === "unsupported") setState("unsupported");
    else setMessage("L'activation n'a pas abouti. Réessaie dans un instant.");
  }

  async function test() {
    setBusy(true);
    setMessage("");
    const sent = await sendTestNotification();
    setBusy(false);
    setMessage(
      sent
        ? "Essai envoyé : il arrive dans quelques secondes."
        : "L'essai n'est pas parti. Réessaie dans un instant.",
    );
  }

  if (!state) {
    return (
      <BloomCard className="space-y-3" aria-busy="true">
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-4 w-5/6" />
      </BloomCard>
    );
  }

  const { title, text } = DEVICE_TEXT[state];
  return (
    <BloomCard variant={state === "enabled" ? "solid" : "lavender"} className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-sans text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {state === "enabled" && (
        <Button variant="outline" disabled={busy} onClick={test} className="w-full bg-card">
          {busy ? "Un instant…" : "Envoyer un essai"}
        </Button>
      )}
      {state === "available" && (
        <Button disabled={busy} onClick={activate} className="w-full">
          {busy ? "Un instant…" : "Activer sur cet appareil"}
        </Button>
      )}
      {state === "needs-install" && (
        <Button variant="outline" onClick={reopenInstallGuide} className="w-full bg-card">
          Voir comment installer Bloom
        </Button>
      )}
      <p role="status" className="text-sm empty:hidden">
        {message}
      </p>
    </BloomCard>
  );
}

/** Rappels d'une même nature : toucher un nom ouvre sa feuille. */
export function ReminderList({ items }: { items: SheetReminder[] }) {
  const { openReminder, sheet } = useReminderSheet();
  return (
    <>
      <ul className="divide-y divide-border">
        {items.map((reminder) => (
          <ReminderRow
            key={reminder.id}
            reminder={reminder}
            onOpen={() => openReminder(reminder)}
          />
        ))}
      </ul>
      {sheet}
    </>
  );
}

/** Son interrupteur répond tout de suite, puis s'enregistre. */
function ReminderRow({ reminder, onOpen }: { reminder: SheetReminder; onOpen: () => void }) {
  const { id, title, enabled } = reminder;
  const when = describeSchedule(reminder.schedule);
  const [on, setOn] = useState(enabled);

  async function toggle(next: boolean) {
    setOn(next);
    const result = await setReminderEnabled({ id, enabled: next }).catch(() => null);
    if (!result?.ok) {
      reportFailure(result);
      setOn(!next);
    }
  }

  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2">
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "min-h-11 min-w-0 flex-1 rounded-xl text-left",
          !on && "text-muted-foreground",
        )}
      >
        <span className="sr-only">Modifier : </span>
        <span className="block truncate">{title}</span>
        <span className="block text-sm text-muted-foreground">{when}</span>
      </button>
      <Switch checked={on} onCheckedChange={toggle} aria-label={`${title}, ${when}`} />
    </li>
  );
}
