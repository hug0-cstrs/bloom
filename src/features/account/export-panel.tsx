"use client";

import { cn } from "cn";
import { DownloadIcon, ShareIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { photoUrl } from "@/features/journal/photos";
import { OFFLINE } from "@/lib/notify";
import { zip } from "@/lib/zip";

type Prepared = { file: File; url: string };
type Status = "idle" | "preparing" | "locked" | "failed" | "tooMany";

const FAILURE: Record<"failed" | "tooMany", string> = {
  failed: "Le fichier n'a pas pu être préparé. Réessaie dans un instant.",
  tooMany: "Tu as déjà préparé plusieurs fichiers. Réessaie dans un quart d'heure.",
};

const FALLBACK_NAME = "bloom-export.json";

function sizeLabel(bytes: number): string {
  const kilobytes = Math.max(1, Math.round(bytes / 1024));
  return kilobytes < 1024 ? `${kilobytes} Ko` : `${Math.round(kilobytes / 1024)} Mo`;
}

/** Photos lues en même temps pendant la préparation. */
const PARALLEL_PHOTOS = 4;

/** Les données seules ou, s'il y a des photos, une archive avec les données et les images. */
async function withPhotos(data: Blob, name: string): Promise<File> {
  const { journalPhotos } = JSON.parse(await data.text()) as { journalPhotos: { id: string }[] };
  if (journalPhotos.length === 0) return new File([data], name, { type: "application/json" });

  const files = [{ name, data }];
  for (let from = 0; from < journalPhotos.length; from += PARALLEL_PHOTOS) {
    const batch = journalPhotos.slice(from, from + PARALLEL_PHOTOS).map(async ({ id }) => {
      const response = await fetch(photoUrl(id, "photo"));
      if (response.status === 404) return []; // Retirée pendant la préparation.
      if (!response.ok) throw new Error(`Photo refused: ${response.status}`);
      return [{ name: `photos/${id}.jpg`, data: await response.blob() }];
    });
    files.push(...(await Promise.all(batch)).flat());
  }
  return new File([await zip(files)], name.replace(/\.json$/, ".zip"), { type: "application/zip" });
}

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
      if (response.status === 423) return setStatus("locked");
      if (response.status === 429) return setStatus("tooMany");
      if (!response.ok) throw new Error(`Export refused: ${response.status}`);
      const disposition = response.headers.get("content-disposition") ?? "";
      const name = /filename="([\w.-]+)"/.exec(disposition)?.[1] ?? FALLBACK_NAME;
      const file = await withPhotos(await response.blob(), name);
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
            {prepared.file.name} · {sizeLabel(prepared.file.size)}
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
        {status === "locked" && (
          <>
            Ton journal est fermé, et ce fichier le contient.{" "}
            <Link
              href="/journal"
              className="inline-block py-3 font-semibold underline underline-offset-4"
            >
              Ouvrir mon journal
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
