"use client";

import { ShareIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { prepareFile, SaveFileLink, type PreparedFile } from "@/components/bloom/save-file";
import { Button } from "@/components/ui/button";
import { reportFailure } from "@/lib/notify";
import { imageUrl, quoted, type InspirationQuote } from "./images";

/**
 * Partage une image. Elle est chargée dès l'ouverture de la feuille : iOS refuse un partage qui
 * n'arrive pas tout de suite après le geste.
 */
export function ShareImage({ id, className }: { id: string; className: string }) {
  const [prepared, setPrepared] = useState<PreparedFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    let url: string | undefined;
    fetch(imageUrl(id, "photo"), { signal: stop.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        const image = await response.blob();
        if (stop.signal.aborted) return;
        const file = prepareFile(new File([image], "inspiration.jpg", { type: "image/jpeg" }));
        url = file.url;
        setPrepared(file);
      })
      .catch(() => {
        if (stop.signal.aborted) return;
        setFailed(true);
        // Le premier chargement est silencieux : on n'a peut-être pas envie de partager.
        if (attempt > 0) reportFailure(null);
      });
    return () => {
      stop.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);

  if (prepared) {
    return (
      <SaveFileLink prepared={prepared} className={className}>
        {prepared.share ? "Partager" : "Télécharger l'image"}
      </SaveFileLink>
    );
  }
  return (
    <Button
      variant="ghost"
      disabled={!failed}
      onClick={() => {
        setFailed(false);
        setAttempt((count) => count + 1);
      }}
      className={className}
    >
      <ShareIcon aria-hidden="true" />
      Partager
    </Button>
  );
}

/** Partage une citation, ou la copie là où le partage n'existe pas. */
export function ShareQuote({
  item: { quote, author },
  className,
}: {
  item: InspirationQuote;
  className: string;
}) {
  async function share() {
    const text = [quoted(quote), author].filter(Boolean).join("\n");
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success("Citation copiée.");
    } catch (error) {
      // Feuille refermée sans choix : rien à signaler.
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("La citation n'a pas pu être partagée.");
    }
  }
  return (
    <Button variant="ghost" onClick={share} className={className}>
      <ShareIcon aria-hidden="true" />
      Partager
    </Button>
  );
}
