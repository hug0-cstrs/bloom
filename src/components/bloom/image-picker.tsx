import { CameraIcon, ImagePlusIcon } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Noun } from "@/lib/images/limits";

/** L'iPhone convertit de lui-même ses photos HEIC vers l'un de ces formats. */
const FORMATS = "image/jpeg,image/png,image/webp";

/** Deux entrées : la photothèque et, au tactile, l'appareil photo (D41). */
export function ImagePicker({
  noun,
  label,
  disabled,
  onPick,
}: {
  noun: Noun;
  label: string;
  disabled?: boolean;
  onPick: (files: File[]) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  function pick({ target }: ChangeEvent<HTMLInputElement>) {
    const files = [...(target.files ?? [])];
    // Remis à zéro : la même image peut être choisie de nouveau.
    target.value = "";
    if (files.length > 0) onPick(files);
  }

  return (
    <>
      <Button
        variant="outline"
        className="bg-card"
        disabled={disabled}
        onClick={() => picker.current?.click()}
      >
        <ImagePlusIcon data-icon="inline-start" strokeWidth={1.75} />
        {label}
      </Button>
      {/* Le sélecteur de photos d'Android ne propose pas l'appareil photo. Sur ordinateur,
          ce bouton ouvrirait le même choix de fichiers : il n'apparaît qu'au tactile. */}
      <Button
        variant="outline"
        size="icon"
        className="hidden bg-card pointer-coarse:inline-flex"
        aria-label="Prendre une photo"
        disabled={disabled}
        onClick={() => camera.current?.click()}
      >
        <CameraIcon strokeWidth={1.75} />
      </Button>
      <input
        ref={picker}
        type="file"
        accept={FORMATS}
        multiple
        hidden
        aria-label={`Choisir des ${noun}s`}
        onChange={pick}
      />
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label="Photo prise avec l'appareil"
        onChange={pick}
      />
    </>
  );
}
