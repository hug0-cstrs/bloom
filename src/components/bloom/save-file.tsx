"use client";

import { cn } from "cn";
import { DownloadIcon, ShareIcon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";

/** `url` est à révoquer quand le fichier ne sert plus. `share` : la feuille de partage l'accepte. */
export type PreparedFile = { file: File; url: string; share: boolean };

/** Sur iPhone, la feuille de partage mène à « Enregistrer dans Fichiers » ou dans Photos. */
function canShareFile(file: File): boolean {
  return (
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] }) &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

export function prepareFile(file: File): PreparedFile {
  return { file, url: URL.createObjectURL(file), share: canShareFile(file) };
}

/**
 * Le second de deux gestes : préparer, puis enregistrer. Le partage doit partir d'un clic,
 * et iOS l'interdit s'il arrive après une longue préparation.
 */
export function SaveFileLink({
  prepared: { file, url, share },
  title,
  className = cn(buttonVariants({ size: "lg" }), "w-full"),
  children,
}: {
  prepared: PreparedFile;
  /** Titre donné à la feuille de partage. */
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  async function save(event: MouseEvent<HTMLAnchorElement>) {
    if (!share) return; // Le lien télécharge le fichier lui-même.
    event.preventDefault();
    try {
      await navigator.share({ files: [file], title });
    } catch (error) {
      // Feuille refermée sans choix : rien à signaler.
      if (error instanceof DOMException && error.name === "AbortError") return;
      window.location.assign(url);
    }
  }

  return (
    <a href={url} download={file.name} onClick={save} className={className}>
      {share ? <ShareIcon aria-hidden="true" /> : <DownloadIcon aria-hidden="true" />}
      {children}
    </a>
  );
}
