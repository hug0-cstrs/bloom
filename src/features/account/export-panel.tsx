"use client";

import { cn } from "cn";
import { DownloadIcon, ShareIcon } from "lucide-react";
import { useEffect, useState, type MouseEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { OFFLINE } from "@/lib/notify";

type Prepared = { file: File; url: string };
type Status = "idle" | "preparing" | "failed" | "tooMany";

const FAILURE: Record<"failed" | "tooMany", string> = {
  failed: "Le fichier n'a pas pu être préparé. Réessaie dans un instant.",
  tooMany: "Tu as déjà préparé plusieurs fichiers. Réessaie dans un quart d'heure.",
};

const FALLBACK_NAME = "bloom-export.json";

/** Sur iPhone, la feuille de partage mène à « Enregistrer dans Fichiers ». */
function canShareFile(file: File): boolean {
  return (
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] }) &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

/**
 * Deux gestes : préparer, puis enregistrer. Le partage doit partir d'un clic,
 * et iOS l'interdit s'il arrive après un téléchargement de plusieurs secondes.
 */
export function ExportPanel({ className }: { className?: string }) {
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [share, setShare] = useState(false);

  useEffect(() => {
    if (!prepared) return;
    return () => URL.revokeObjectURL(prepared.url);
  }, [prepared]);

  async function prepare() {
    setStatus("preparing");
    try {
      const response = await fetch("/api/export", { cache: "no-store" });
      if (response.status === 429) return setStatus("tooMany");
      if (!response.ok) throw new Error(`Export refused: ${response.status}`);
      const disposition = response.headers.get("content-disposition") ?? "";
      const name = /filename="([\w.-]+)"/.exec(disposition)?.[1] ?? FALLBACK_NAME;
      const file = new File([await response.blob()], name, { type: "application/json" });
      setShare(canShareFile(file));
      setPrepared({ file, url: URL.createObjectURL(file) });
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }

  async function save(event: MouseEvent<HTMLAnchorElement>) {
    if (!prepared || !share) return; // Le lien télécharge le fichier lui-même.
    event.preventDefault();
    try {
      await navigator.share({ files: [prepared.file], title: "Mes données Bloom" });
    } catch (error) {
      // Feuille refermée sans choix : rien à signaler.
      if (error instanceof DOMException && error.name === "AbortError") return;
      window.location.assign(prepared.url);
    }
  }

  const failure = status === "failed" || status === "tooMany" ? status : null;
  const offline = failure === "failed" && typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <div className={cn("space-y-3", className)}>
      {prepared ? (
        <>
          <a
            href={prepared.url}
            download={prepared.file.name}
            onClick={save}
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            {share ? <ShareIcon aria-hidden="true" /> : <DownloadIcon aria-hidden="true" />}
            Enregistrer le fichier
          </a>
          <p role="status" className="text-center text-sm text-muted-foreground">
            {prepared.file.name} · {Math.max(1, Math.round(prepared.file.size / 1024))} Ko
          </p>
        </>
      ) : (
        <Button
          size="lg"
          variant="outline"
          aria-disabled={status === "preparing"}
          onClick={status === "preparing" ? undefined : prepare}
          className="w-full bg-card aria-disabled:opacity-70"
        >
          <DownloadIcon aria-hidden="true" />
          {status === "preparing" ? "Préparation…" : "Préparer mon fichier"}
        </Button>
      )}
      <p role="alert" className="text-center text-sm text-destructive empty:hidden">
        {failure && (offline ? OFFLINE : FAILURE[failure])}
      </p>
    </div>
  );
}
