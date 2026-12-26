"use client";

import { CheckIcon } from "lucide-react";
import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { pickOne } from "@/components/bloom/choice";
import { ConfirmDelete } from "@/components/bloom/confirm-delete";
import { Illustration } from "@/components/bloom/illustration";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ColorField } from "@/features/habits/color-field";
import { imageUrl } from "@/features/inspiration/images";
import type { ActionResult } from "@/lib/actions";
import { OFFLINE } from "@/lib/notify";
import { deleteUniverse, saveUniverse } from "./actions";
import { PICTURES } from "./look";
import { MAX_NAME, MAX_TAGLINE, type UniverseDraft } from "./schemas";

/** Dans la liste des aquarelles : l'image d'Inspiration en couverture. */
const COVER = "cover";

/**
 * Feuille de création et de modification. `universe` reste rempli pendant la fermeture,
 * pour que son contenu ne change pas sous les yeux.
 */
export function UniverseSheet({
  open,
  onOpenChange,
  universe,
  onDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  universe: UniverseDraft;
  /** Une fois l'univers supprimé. Inutile à la création. */
  onDeleted?: () => void;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div>
            <DrawerTitle>{universe.id ? "Modifier l'univers" : "Nouvel univers"}</DrawerTitle>
            <DrawerDescription>Un coin à toi, à l&apos;ambiance que tu choisis.</DrawerDescription>
          </div>
          <UniverseForm
            initial={universe}
            onDone={() => onOpenChange(false)}
            onDeleted={onDeleted}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function UniverseForm({
  initial,
  onDone,
  onDeleted,
}: {
  initial: UniverseDraft;
  onDone: () => void;
  onDeleted?: () => void;
}) {
  const { id } = initial;
  const fieldId = useId();
  const [name, setName] = useState(initial.name);
  const [tagline, setTagline] = useState(initial.tagline);
  const [accent, setAccent] = useState(initial.accent);
  const [illustration, setIllustration] = useState(initial.illustration);
  const [keepCover, setKeepCover] = useState(initial.cover !== null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const picture = keepCover ? COVER : illustration;

  /** Lance une action, puis referme la feuille avec un message. */
  function run(action: () => Promise<ActionResult>, done: string, then?: () => void) {
    setError("");
    startTransition(async () => {
      const result = await action().catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(done);
      onDone();
      then?.();
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Donne un nom à ton univers.");
      return;
    }
    run(
      () => saveUniverse({ id, name, tagline, accent, illustration, keepCover }),
      id ? "Univers enregistré." : "Univers créé.",
    );
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-name`}>Nom</Label>
        <Input
          id={`${fieldId}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${fieldId}-error`}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-tagline`}>Phrase d&apos;ambiance (facultatif)</Label>
        <Input
          id={`${fieldId}-tagline`}
          value={tagline}
          onChange={(event) => setTagline(event.target.value)}
          maxLength={MAX_TAGLINE}
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>

      <ColorField value={accent} onChange={setAccent} />

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">
          {initial.cover ? "Image" : "Aquarelle"}
        </legend>
        <ToggleGroup
          value={[picture]}
          onValueChange={pickOne(picture, (next: typeof picture) => {
            setKeepCover(next === COVER);
            if (next !== COVER) setIllustration(next);
          })}
          className="grid w-full grid-cols-3 gap-3"
        >
          {initial.cover && (
            <PictureItem value={COVER} label="Ton image">
              {/* eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session. */}
              <img src={imageUrl(initial.cover, "vignette")} alt="" className={PICTURE} />
            </PictureItem>
          )}
          {PICTURES.map(({ name, label }) => (
            <PictureItem key={name} value={name} label={label}>
              <Illustration name={name} sizes="130px" className={PICTURE} />
            </PictureItem>
          ))}
        </ToggleGroup>
      </fieldset>

      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : id ? "Enregistrer" : "Créer l'univers"}
        </Button>
        {id && (
          <ConfirmDelete
            name={initial.name}
            label="Supprimer l'univers"
            consequence="Tes routines, tes habitudes et tes inspirations restent : seul cet espace disparaît."
            pending={pending}
            onConfirm={() => run(() => deleteUniverse({ id }), "Univers supprimé.", onDeleted)}
          />
        )}
      </div>
    </form>
  );
}

const PICTURE = "size-full rounded-2xl border border-border/60 object-cover";

function PictureItem({
  value,
  label,
  children,
}: {
  value: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <ToggleGroupItem
      value={value}
      aria-label={label}
      className="relative aspect-4/3 h-auto w-full rounded-2xl p-0 ring-offset-2 ring-offset-popover focus-visible:outline-2 focus-visible:outline-offset-4 aria-pressed:ring-2 aria-pressed:ring-ring"
    >
      {children}
      <span className="absolute top-1.5 left-1.5 hidden size-5 place-items-center rounded-full bg-primary text-primary-foreground group-aria-pressed/toggle:grid">
        <CheckIcon aria-hidden="true" className="size-3" />
      </span>
    </ToggleGroupItem>
  );
}
