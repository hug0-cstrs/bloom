import type { SaveStatus } from "@/lib/autosaver";

/** Seul un problème est annoncé : « Enregistré » à chaque pause couperait la lecture d'écran. */
export function SaveLine({
  status,
  error,
  hidden,
}: {
  status: SaveStatus;
  error: string | null;
  hidden: boolean;
}) {
  const waiting = status === "waiting";
  return (
    <div className="min-w-0 flex-1 px-1 text-sm text-muted-foreground">
      <p role="status" className="empty:hidden">
        {waiting ? (error ?? "Hors connexion : gardée sur cet appareil.") : null}
      </p>
      {!waiting && !hidden && status !== "idle" && (
        <p>{status === "saving" ? "Enregistrement…" : "Enregistré"}</p>
      )}
    </div>
  );
}
