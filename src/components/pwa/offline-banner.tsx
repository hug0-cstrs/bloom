"use client";

import { CloudOffIcon } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useOutbox } from "@/features/offline/use-outbox";
import { formatTimeFr } from "@/lib/format-time";
import { copiedAt } from "@/lib/offline-copy";

const RETRY_MS = 10_000;

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}
const never = () => () => undefined;

/** « à 8 h 12 », ou « le 26 décembre à 8 h 12 » un autre jour. Par `Intl` : sans date-fns. */
export function copyTime(copied: Date, now: Date): string {
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat("fr", { day: "numeric", month: "long" });
  const time = `à ${formatTimeFr(clock.format(copied))}`;
  if (copied.toDateString() === now.toDateString()) return time;
  return `le ${day.format(copied).replace(/^1 /, "1er ")} ${time}`;
}

/** Recharger effacerait un texte en cours de saisie. */
function isBusy(): boolean {
  return (
    document.hidden ||
    // Une feuille fermée peut rester dans la page, cachée (ajout rapide).
    [...document.querySelectorAll('[role="dialog"]')].some((d) => d.getClientRects().length > 0) ||
    Boolean(document.activeElement?.matches("input, textarea"))
  );
}

async function reloadIfBack() {
  if (isBusy()) return;
  const back = await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" }).then(
    ({ ok }) => ok,
    () => false,
  );
  if (back && !isBusy()) window.location.reload();
}

/** Dit que la page est une copie, et la remplace dès que le réseau revient. */
export function OfflineBanner() {
  const { gestures, waiting } = useOutbox();
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const copied = useSyncExternalStore(
    never,
    () => copiedAt,
    () => null,
  );

  useEffect(() => {
    if (copied === null) return;
    const timer = setInterval(reloadIfBack, RETRY_MS);
    window.addEventListener("online", reloadIfBack);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", reloadIfBack);
    };
  }, [copied]);

  const lost = copied !== null || !online;
  const kept = gestures.length;
  return (
    <div role="status" data-offline-banner className="pt-safe-3 empty:hidden">
      {(lost || waiting) && (
        <div className="flex min-h-13 items-center gap-3 rounded-3xl border border-border/60 bg-card py-1.5 pr-2 pl-4 text-sm shadow-soft">
          <CloudOffIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1 py-0.5">
            <p>
              {lost ? "Hors connexion" : "Connexion difficile"}
              {copied !== null &&
                ` · dernière mise à jour ${copyTime(new Date(copied), new Date())}`}
            </p>
            {kept > 0 && (
              <p className="text-muted-foreground">
                {kept > 1
                  ? `${kept} gestes gardés, envoyés au retour du réseau`
                  : "1 geste gardé, envoyé au retour du réseau"}
              </p>
            )}
          </div>
          {copied !== null && (
            <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>
              Réessayer
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
