"use client";

import { cn } from "cn";
import { ChevronLeftIcon, StarIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { MoodPicker } from "@/features/checkins/mood-picker";
import type { MoodId } from "@/features/checkins/moods";
import type { LocalDate } from "@/lib/dates";
import { reportFailure, succeeds } from "@/lib/notify";
import { deleteEntry, setFavorite } from "./actions";
import type { Draft } from "./drafts";
import { ENTRY_TYPES, GRATITUDE_HINTS, type EntryType } from "./entry-types";
import {
  changeType,
  isBlank,
  MAX_ANSWER,
  MAX_CONTENT,
  MAX_TITLE,
  sameText,
  type EntryText,
} from "./logic";
import { PageKeywords } from "./page-keywords";
import { PagePhotos } from "./page-photos";
import { PaperField } from "@/components/bloom/paper-field";
import type { Photo } from "./photos";
import { SaveLine } from "@/components/bloom/save-line";
import { Sprig } from "./sprig";
import { setLastDeleted } from "./trash";
import { TypeSheet } from "./type-sheet";
import { useDraft, useEntry } from "./use-entry";

type EntryEditorProps = {
  owner: string;
  id: string;
  date: LocalDate;
  /** Ce qui est enregistré. Une page neuve est blanche, ou porte le nom de la carte tirée. */
  saved: EntryText;
  /** Celle de la carte tirée, en haut de sa page. */
  question?: string;
  exists: boolean;
  favorite: boolean;
  photos: Photo[];
  /** Mots-clés déjà utilisés dans le journal. */
  knownKeywords: string[];
  /** Météo intérieure de la journée de la page. */
  mood: MoodId | null;
  /** Date et lune, préparées par le serveur. */
  day: ReactNode;
};

/** Un brouillon remplace ce que le serveur a affiché. Sans brouillon, rien ne bouge. */
export function EntryEditor(props: EntryEditorProps) {
  const draft = useDraft(props.owner, props.id);
  return <Page key={draft ? "draft" : "saved"} {...props} draft={draft} />;
}

function Page({
  owner,
  id,
  date,
  saved,
  question,
  exists,
  favorite,
  photos,
  knownKeywords,
  mood,
  day,
  draft,
}: EntryEditorProps & { draft: Draft | null }) {
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const { text, status, error, session, change } = useEntry({
    owner,
    id,
    date,
    saved,
    exists,
    draft,
  });

  function chooseType(type: EntryType) {
    const next = changeType(text, type);
    if (next) change(next);
    else toast.error("Ta page est trop longue pour changer de type.");
  }

  async function remove() {
    setRemoving(true);
    await session.cancel();
    const result = await deleteEntry({ id }).catch(() => null);
    if (result?.ok) {
      session.forget();
      // Avec le texte affiché : une dernière phrase pas encore envoyée revient aussi.
      setLastDeleted({ ...result.data, ...text });
      router.replace("/journal");
    } else {
      reportFailure(result);
      session.change(text);
    }
    setRemoving(false);
  }

  const { prompt, placeholder } = ENTRY_TYPES[text.type];

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pb-safe-24 lg:max-w-2xl">
      <div className="sticky top-0 z-10 -mx-5 flex items-center gap-2 bg-background px-5 pt-safe-4 pb-3">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-grain" />
        <Link
          href="/journal"
          aria-label="Retour au journal"
          className={cn(
            buttonVariants({ variant: "outline", size: "icon" }),
            "bg-card shadow-soft",
          )}
        >
          <ChevronLeftIcon />
        </Link>
        <SaveLine
          status={status}
          error={error}
          hidden={!exists && (isBlank(text) || sameText(text, saved))}
        />
        {exists && (
          <>
            <FavoriteButton id={id} favorite={favorite} />
            <Button
              variant="ghost"
              size="icon"
              aria-label="Supprimer la page"
              disabled={removing}
              onClick={remove}
            >
              <Trash2Icon strokeWidth={1.75} />
            </Button>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <TypeSheet type={text.type} onChange={chooseType} disabled={removing} />
        {day}
      </div>

      <h1 className="mt-8 type-title text-balance italic">
        {(text.type === "tirage" && question) || prompt}
      </h1>

      <PaperField
        label="Titre, facultatif"
        value={text.title}
        onChange={(title) => change({ ...text, title })}
        placeholder="Donne un titre à ta page"
        maxLength={MAX_TITLE}
        readOnly={removing}
        singleLine
        font="font-display text-[1.375rem]/7 font-medium"
        inset="py-2"
        className="mt-4 border-b border-input focus-within:border-ring focus-within:shadow-[0_1px_0_0_var(--ring)]"
      />

      {text.type === "humeur" && (
        <div className="mt-6">
          <MoodPicker date={date} mood={mood} question="Quel temps fait-il en toi ?" />
        </div>
      )}

      {text.type === "gratitude" && (
        <ol className="mt-6 space-y-3">
          {GRATITUDE_HINTS.map((hint, index) => (
            <li key={hint} className="flex gap-3">
              <span
                aria-hidden="true"
                className="w-5 shrink-0 pt-2.5 font-display text-lg/8 font-semibold text-muted-foreground"
              >
                {index + 1}.
              </span>
              <PaperField
                label={`Gratitude ${index + 1}`}
                value={text.answers[index] ?? ""}
                onChange={(answer) =>
                  change({ ...text, answers: text.answers.with(index, answer) })
                }
                placeholder={hint}
                maxLength={MAX_ANSWER}
                readOnly={removing}
                inset="px-4 py-2.5"
                className="min-w-0 flex-1 rounded-2xl border border-input bg-card focus-within:border-ring focus-within:ring-2 focus-within:ring-ring"
              />
            </li>
          ))}
        </ol>
      )}

      <PaperField
        label="Ta page"
        value={text.content}
        onChange={(content) => change({ ...text, content })}
        placeholder={placeholder}
        maxLength={MAX_CONTENT}
        readOnly={removing}
        // Le trait de marge s'allume pendant l'écriture : c'est le focus visible du champ.
        className="relative mt-6 min-h-64 flex-1 bg-ruled before:absolute before:inset-y-0 before:-left-3 before:w-0.5 before:rounded-full before:bg-ring before:opacity-0 before:transition-opacity focus-within:before:opacity-100"
      />
      <PageKeywords
        keywords={text.keywords}
        known={knownKeywords}
        onChange={(keywords) => change({ ...text, keywords })}
        disabled={removing}
      />
      <PagePhotos entry={id} photos={photos} createPage={session.create} disabled={removing} />
      <Sprig />
    </div>
  );
}

function FavoriteButton({ id, favorite }: { id: string; favorite: boolean }) {
  const [shown, setShown] = useOptimistic(favorite);

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Page favorite"
      aria-pressed={shown}
      onClick={() =>
        startTransition(async () => {
          setShown(!shown);
          await succeeds(setFavorite({ id, favorite: !shown }));
        })
      }
    >
      <StarIcon strokeWidth={1.75} className={cn(shown && "fill-gold")} />
    </Button>
  );
}
