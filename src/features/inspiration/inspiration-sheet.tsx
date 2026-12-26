"use client";

import { cn } from "cn";
import { ImageIcon, PencilIcon, SparklesIcon, StarIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { ChoiceList, toggled, type Choice } from "@/components/bloom/choice-list";
import { Button, buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { OFFLINE } from "@/lib/notify";
import type { ActionResult } from "@/lib/actions";
import { setInspirationCovers, setInspirationUniverses } from "./actions";
import { imageUrl, quoted, type Inspiration } from "./images";
import { QuoteForm } from "./quote-form";
import { ShareImage, ShareQuote } from "./share";

const ROW = cn(
  buttonVariants({ variant: "ghost" }),
  "h-13 w-full justify-start gap-4 rounded-2xl px-4 text-base font-medium [&_svg]:text-muted-foreground",
);

/** Ce que la feuille sait faire d'une inspiration, fourni par le mur. */
export type SheetTools = {
  universes: Choice[];
  onFavorite: (item: Inspiration) => void;
  onRemove: (item: Inspiration) => void;
};

/** Tout ce qu'on peut faire d'une inspiration : la même feuille à l'appui long et depuis l'image. */
export function InspirationSheet({
  item,
  open,
  onOpenChange,
  ...tools
}: SheetTools & {
  item: Inspiration;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <Steps item={item} onDone={() => onOpenChange(false)} {...tools} />
      </DrawerContent>
    </Drawer>
  );
}

/** Le bouton touché a disparu avec son étape : le focus reprend au titre de la suivante. */
const focus = (title: HTMLElement | null) => title?.focus();

function Steps({
  item,
  onDone,
  universes,
  onFavorite,
  onRemove,
}: SheetTools & { item: Inspiration; onDone: () => void }) {
  const [step, setStep] = useState<"menu" | "universes" | "cover" | "quote">("menu");

  if (step === "universes") {
    return (
      <UniversesForm
        title="Ranger dans un univers"
        description="Une inspiration peut vivre dans plusieurs univers."
        done="C'est rangé."
        initial={item.universes}
        universes={universes}
        onSave={(chosen) => setInspirationUniverses({ id: item.id, universes: chosen })}
        onDone={onDone}
      />
    );
  }
  if (step === "cover") {
    return (
      <UniversesForm
        title="Mettre en couverture"
        description="Ton image remplace l'aquarelle des univers choisis."
        done="Couverture enregistrée."
        initial={item.covers}
        universes={universes}
        onSave={(chosen) => setInspirationCovers({ id: item.id, universes: chosen })}
        onDone={onDone}
      />
    );
  }
  if (step === "quote" && item.kind === "quote") {
    return (
      <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
        <DrawerTitle ref={focus} tabIndex={-1} className="outline-none">
          Modifier la citation
        </DrawerTitle>
        <QuoteForm item={item} onDone={onDone} />
      </div>
    );
  }

  const places = universes.filter(({ id }) => item.universes.includes(id)).map(({ name }) => name);
  return (
    <div className="overflow-y-auto overscroll-contain pt-6 pb-safe-6">
      <div className="px-6 pb-4">
        {item.kind === "quote" ? (
          <>
            <DrawerTitle className="wrap-anywhere whitespace-pre-line italic">
              {quoted(item.quote)}
            </DrawerTitle>
            {item.author && <p className="mt-2 text-sm wrap-anywhere">{item.author}</p>}
          </>
        ) : (
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session. */}
            <img
              src={imageUrl(item.id, "vignette")}
              alt=""
              className="size-16 rounded-2xl border border-border object-cover"
            />
            <DrawerTitle>Ton image</DrawerTitle>
          </div>
        )}
        <DrawerDescription className="mt-2 wrap-anywhere">
          {places.length > 0 ? `Dans ${places.join(", ")}` : "Dans aucun univers pour l'instant"}
        </DrawerDescription>
      </div>
      <ul className="px-2">
        <li>
          <Button
            variant="ghost"
            className={ROW}
            onClick={() => {
              onFavorite(item);
              onDone();
            }}
          >
            <StarIcon aria-hidden="true" className={cn(item.favorite && "fill-gold")} />
            {item.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
          </Button>
        </li>
        <li>
          <Button variant="ghost" className={ROW} onClick={() => setStep("universes")}>
            <SparklesIcon aria-hidden="true" />
            Ranger dans un univers
          </Button>
        </li>
        {item.kind === "image" && (
          <li>
            <Button variant="ghost" className={ROW} onClick={() => setStep("cover")}>
              <ImageIcon aria-hidden="true" />
              Mettre en couverture
            </Button>
          </li>
        )}
        {item.kind === "quote" && (
          <li>
            <Button variant="ghost" className={ROW} onClick={() => setStep("quote")}>
              <PencilIcon aria-hidden="true" />
              Modifier
            </Button>
          </li>
        )}
        <li>
          {item.kind === "quote" ? (
            <ShareQuote item={item} className={ROW} />
          ) : (
            <ShareImage id={item.id} className={ROW} />
          )}
        </li>
        <li>
          <Button
            variant="ghost"
            className={cn(ROW, "text-destructive [&_svg]:text-destructive")}
            onClick={() => {
              onDone();
              onRemove(item);
            }}
          >
            <Trash2Icon aria-hidden="true" />
            Supprimer
          </Button>
        </li>
      </ul>
    </div>
  );
}

/** Coche des univers, enregistrés en une seule fois. */
function UniversesForm({
  title,
  description,
  done,
  initial,
  universes,
  onSave,
  onDone,
}: {
  title: string;
  description: string;
  /** Message une fois enregistré. */
  done: string;
  initial: string[];
  universes: Choice[];
  onSave: (chosen: string[]) => Promise<ActionResult<unknown>>;
  onDone: () => void;
}) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(initial));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    startTransition(async () => {
      const ids = universes.flatMap(({ id }) => (chosen.has(id) ? [id] : []));
      const result = await onSave(ids).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(done);
      onDone();
    });
  }

  const header = (
    <div className="px-6 pt-6 pb-4">
      <DrawerTitle ref={focus} tabIndex={-1} className="outline-none">
        {title}
      </DrawerTitle>
      <DrawerDescription>{description}</DrawerDescription>
    </div>
  );

  if (universes.length === 0) {
    return (
      <>
        {header}
        <div className="space-y-6 px-6 pb-safe-6">
          <p className="text-muted-foreground">Crée d&apos;abord un univers.</p>
          <Link href="/univers" className={buttonVariants({ size: "lg" })}>
            Voir mes univers
          </Link>
        </div>
      </>
    );
  }

  return (
    <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
        <ChoiceList
          title="Univers"
          choices={universes}
          chosen={chosen}
          onToggle={(id, checked) => setChosen((current) => toggled(current, id, checked))}
        />
      </div>
      {/* Hors du défilement : le bouton reste visible sous une longue liste. */}
      <div className="space-y-3 border-t border-border/60 px-6 pt-4 pb-safe-6">
        <p role="alert" className="text-sm text-destructive empty:hidden">
          {error}
        </p>
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : "Enregistrer"}
        </Button>
      </div>
    </form>
  );
}
