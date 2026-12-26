"use client";

import { cn } from "cn";
import { DownloadIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { prepareFile, SaveFileLink, type PreparedFile } from "@/components/bloom/save-file";
import { Button } from "@/components/ui/button";
import { imageUrl } from "@/features/inspiration/images";
import { photoUrl } from "@/features/journal/photos";
import { OFFLINE } from "@/lib/notify";
import { zip } from "@/lib/zip";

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

/** Images lues en même temps pendant la préparation. */
const PARALLEL_IMAGES = 4;

/** Les données seules ou, s'il y a des images, une archive avec les données et les images. */
async function withImages(data: Blob, name: string): Promise<File> {
  const { journalPhotos, inspirations } = JSON.parse(await data.text()) as {
    journalPhotos: { id: string }[];
    inspirations: { id: string; quote: string | null }[];
  };
  const images = [
    ...journalPhotos.map(({ id }) => ({ name: `photos/${id}.jpg`, url: photoUrl(id, "photo") })),
    ...inspirations
      .filter(({ quote }) => quote === null)
      .map(({ id }) => ({ name: `inspirations/${id}.jpg`, url: imageUrl(id, "photo") })),
  ];
  if (images.length === 0) return new File([data], name, { type: "application/json" });

  const files = [{ name, data }];
  for (let from = 0; from < images.length; from += PARALLEL_IMAGES) {
    const batch = images.slice(from, from + PARALLEL_IMAGES).map(async (image) => {
      const response = await fetch(image.url);
      if (response.status === 404) return []; // Retirée pendant la préparation.
      if (!response.ok) throw new Error(`Image refused: ${response.status}`);
      return [{ name: image.name, data: await response.blob() }];
    });
    files.push(...(await Promise.all(batch)).flat());
  }
  return new File([await zip(files)], name.replace(/\.json$/, ".zip"), { type: "application/zip" });
}

/** Deux gestes : préparer, puis enregistrer (voir `SaveFileLink`). */
export function ExportPanel({ className }: { className?: string }) {
  const [prepared, setPrepared] = useState<PreparedFile | null>(null);
  const [status, setStatus] = useState<Status>("idle");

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
      const file = await withImages(await response.blob(), name);
      setPrepared(prepareFile(file));
      setStatus("idle");
    } catch {
      setStatus("failed");
    }
  }

  const failure = status === "failed" || status === "tooMany" ? status : null;
  const offline = failure === "failed" && typeof navigator !== "undefined" && !navigator.onLine;

  return (
    <div className={cn("space-y-3", className)}>
      {prepared ? (
        <>
          <SaveFileLink prepared={prepared} title="Mes données Bloom">
            Enregistrer le fichier
          </SaveFileLink>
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
