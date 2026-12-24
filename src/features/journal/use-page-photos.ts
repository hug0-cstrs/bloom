import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { OFFLINE, succeeds } from "@/lib/notify";
import { deletePhoto, restorePhoto } from "./actions";
import { MAX_PHOTOS, photoUrl, type Photo } from "./photos";
import { preparePhoto, type PreparedPhoto } from "./prepare-photo";

const UNDO_MS = 10_000;

/** Une photo choisie sur l'appareil. `sent` : rangée, la page va la reprendre. */
type Upload = {
  id: string;
  file: File;
  prepared: PreparedPhoto | null;
  status: "sending" | "failed" | "sent";
};

/** Ce que l'écran montre : une photo enregistrée, ou une photo en route. */
export type Tile = { id: string; src: string | null; status: "saved" | "sending" | "failed" };

/** `null` : la photo est enregistrée. Sinon, le message à montrer. */
async function sendPhoto(
  entry: string,
  id: string,
  { photo, thumb }: PreparedPhoto,
): Promise<string | null> {
  const form = new FormData();
  form.set("id", id);
  form.set("entry", entry);
  form.set("photo", photo);
  form.set("thumb", thumb);
  try {
    const response = await fetch("/api/journal/photos", { method: "POST", body: form });
    if (response.ok) return null;
    const { error } = (await response.json()) as { error?: string };
    return error ?? OFFLINE;
  } catch {
    return OFFLINE;
  }
}

/** Les photos d'une page : celles du serveur, celles qui partent, et la dernière retirée. */
export function usePagePhotos({
  entry,
  saved,
  createPage,
}: {
  entry: string;
  saved: Photo[];
  /** Enregistre la page si elle est neuve : une photo a besoin d'une page. */
  createPage: () => Promise<boolean>;
}) {
  const router = useRouter();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [removed, setRemoved] = useState<Photo | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!removed || pending) return;
    const timer = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed, pending]);

  const update = (id: string, change: Partial<Upload>) =>
    setUploads((all) =>
      all.map((upload) => (upload.id === id ? { ...upload, ...change } : upload)),
    );
  const forget = (id: string) => setUploads((all) => all.filter((upload) => upload.id !== id));

  const savedIds = new Set(saved.map(({ id }) => id));
  const previews = new Map(uploads.map(({ id, prepared }) => [id, prepared?.preview]));
  const tiles: Tile[] = [
    ...saved.map(({ id }) => ({
      id,
      // L'aperçu déjà affiché reste en place : rien ne clignote après l'envoi.
      src: previews.get(id) ?? photoUrl(id, "vignette"),
      status: "saved" as const,
    })),
    ...uploads
      .filter(({ id }) => !savedIds.has(id))
      .map(({ id, prepared, status }) => ({
        id,
        src: prepared?.preview ?? null,
        status: status === "failed" ? ("failed" as const) : ("sending" as const),
      })),
  ];
  const places = Math.max(0, MAX_PHOTOS - tiles.length);

  async function send(upload: Upload) {
    update(upload.id, { status: "sending" });
    const prepared = upload.prepared ?? (await preparePhoto(upload.file).catch(() => null));
    if (!prepared) {
      forget(upload.id);
      toast.error("Cette photo n'a pas pu être lue. Essaie avec une autre.");
      return;
    }
    update(upload.id, { prepared });
    const problem = (await createPage()) ? await sendPhoto(entry, upload.id, prepared) : OFFLINE;
    if (problem) {
      update(upload.id, { status: "failed" });
      toast.error(problem);
      return;
    }
    update(upload.id, { status: "sent" });
    router.refresh();
  }

  async function add(files: File[]) {
    const chosen = files.slice(0, places).map((file) => ({
      id: crypto.randomUUID(),
      file,
      prepared: null,
      status: "sending" as const,
    }));
    if (chosen.length < files.length) toast.error(`${MAX_PHOTOS} photos au plus par page.`);
    setUploads((all) => [...all, ...chosen]);
    // Une à la fois : un téléphone manque vite de mémoire avec plusieurs grandes photos.
    for (const upload of chosen) await send(upload);
  }

  function retry(id: string) {
    const upload = uploads.find((candidate) => candidate.id === id);
    if (upload) void send(upload);
  }

  function remove(id: string) {
    const photo = saved.find((candidate) => candidate.id === id);
    if (!photo) return forget(id);
    startTransition(async () => {
      if (!(await succeeds(deletePhoto({ id })))) return;
      forget(id);
      setRemoved(photo);
    });
  }

  function undo() {
    if (!removed) return;
    startTransition(async () => {
      if (await succeeds(restorePhoto({ ...removed, entry }))) setRemoved(null);
    });
  }

  return { tiles, places, removed, pending, add, retry, remove, undo };
}
