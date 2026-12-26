import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { OFFLINE } from "@/lib/notify";
import type { Noun } from "./limits";
import { prepareImage, type PreparedImage } from "./prepare";

/** Une image choisie sur l'appareil. `sent` : rangée, l'écran va la reprendre du serveur. */
type Upload = {
  id: string;
  /** Envoyés avec elle, les mêmes à chaque essai. */
  fields: Record<string, string>;
  /** Gardés jusqu'à l'envoi seulement : plusieurs grandes images pèsent lourd en mémoire. */
  file: File | null;
  prepared: PreparedImage | null;
  /** Vignette à montrer tout de suite, et ses proportions. */
  preview: string | null;
  ratio: number;
  status: "sending" | "failed" | "sent";
};

/** Le serveur a refusé cette image précise : inutile de la renvoyer. */
const UNREADABLE = 400;

/** `null` : l'image est enregistrée. */
async function post(
  endpoint: string,
  fields: Record<string, string>,
  { photo, thumb }: PreparedImage,
): Promise<{ status: number; message: string } | null> {
  const form = new FormData();
  Object.entries(fields).forEach(([name, value]) => form.set(name, value));
  form.set("photo", photo);
  form.set("thumb", thumb);
  try {
    const response = await fetch(endpoint, { method: "POST", body: form });
    if (response.ok) return null;
    const { error } = (await response.json()) as { error?: string };
    return { status: response.status, message: error ?? OFFLINE };
  } catch {
    return { status: 0, message: OFFLINE };
  }
}

/** Les images qui partent vers le serveur : réduites sur l'appareil, puis envoyées une à une. */
export function useUploads({
  endpoint,
  noun,
  before,
}: {
  endpoint: string;
  noun: Noun;
  /** À réussir avant le premier envoi. */
  before?: () => Promise<boolean>;
}) {
  const router = useRouter();
  const [uploads, setUploads] = useState<Upload[]>([]);

  const update = (ids: string[], change: Partial<Upload>) =>
    setUploads((all) =>
      all.map((upload) => (ids.includes(upload.id) ? { ...upload, ...change } : upload)),
    );
  const forget = (id: string) => setUploads((all) => all.filter((upload) => upload.id !== id));

  /** Une à la fois : un téléphone manque vite de mémoire avec plusieurs grandes images. */
  async function send(queue: Upload[]) {
    const skip = (id: string) => {
      forget(id);
      toast.error(`Cette ${noun} n'a pas pu être lue. Essaie avec une autre.`);
    };
    for (const [index, { id, fields, file, prepared: ready }] of queue.entries()) {
      const prepared = ready ?? (file && (await prepareImage(file).catch(() => null)));
      if (!prepared) {
        skip(id);
        continue;
      }
      const { preview, ratio } = prepared;
      update([id], { prepared, preview, ratio, file: null });
      const problem =
        !before || (await before())
          ? await post(endpoint, { ...fields, id }, prepared)
          : { status: 0, message: OFFLINE };
      if (problem?.status === UNREADABLE) {
        skip(id);
        continue;
      }
      if (problem) {
        // La suite échouerait aussi : elle attend, avec un seul message.
        const waiting = queue.slice(index).map((upload) => upload.id);
        update(waiting, { status: "failed" });
        toast.error(problem.message);
        return;
      }
      update([id], { status: "sent", prepared: null });
      router.refresh();
    }
  }

  function add(files: File[], fields: Record<string, string> = {}) {
    const chosen = files.map((file) => ({
      id: crypto.randomUUID(),
      fields,
      file,
      prepared: null,
      preview: null,
      ratio: 1,
      status: "sending" as const,
    }));
    setUploads((all) => [...all, ...chosen]);
    return send(chosen);
  }

  /** Renvoie tout ce qui a échoué : après une coupure, un seul geste suffit. */
  function retry() {
    const failed = uploads.filter(({ status }) => status === "failed");
    update(
      failed.map(({ id }) => id),
      { status: "sending" },
    );
    void send(failed);
  }

  return { uploads, add, retry, forget };
}
