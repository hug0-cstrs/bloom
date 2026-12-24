import { cn } from "cn";
import { StarIcon } from "lucide-react";
import Link from "next/link";
import { BloomCard } from "@/components/bloom/card";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { MOOD_ICONS } from "@/features/checkins/mood-icons";
import { MOODS, type MoodId } from "@/features/checkins/moods";
import { ENTRY_TYPES, type EntryType } from "./entry-types";
import type { Excerpt } from "./logic";

export const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

/** Une page prête à afficher : la date et la lune sont calculées par le serveur. */
export type EntryPreview = {
  id: string;
  type: EntryType;
  favorite: boolean;
  dateLabel: string;
  moon: { illumination: number; waxing: boolean };
  excerpt: Excerpt;
  /** Pour une page d'humeur : la météo intérieure de sa journée. */
  mood: MoodId | null;
};

export function EntryList({ entries }: { entries: EntryPreview[] }) {
  return (
    <ul className="mt-6 grid gap-4 lg:grid-cols-2">
      {entries.map((entry) => (
        <li key={entry.id}>
          <EntryCard entry={entry} />
        </li>
      ))}
    </ul>
  );
}

function EntryCard({ entry }: { entry: EntryPreview }) {
  const { icon: Icon, label, tint } = ENTRY_TYPES[entry.type];

  return (
    <Link href={`/journal/${entry.id}`} className={cn("block h-full rounded-3xl", FOCUS)}>
      <BloomCard className="h-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <span
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
              tint,
            )}
          >
            <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />
            {label}
          </span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
            {entry.favorite && (
              <StarIcon role="img" aria-label="Favorite" className="size-4 fill-gold" />
            )}
            {entry.dateLabel}
            <MoonPhase {...entry.moon} className="size-4.5" />
          </span>
        </div>
        {entry.excerpt.title && (
          <h2 className="line-clamp-2 font-display text-xl/7 font-semibold wrap-anywhere">
            {entry.excerpt.title}
          </h2>
        )}
        {entry.mood && <MoodLine mood={entry.mood} />}
        <EntryExcerpt excerpt={entry.excerpt} />
      </BloomCard>
    </Link>
  );
}

function MoodLine({ mood }: { mood: MoodId }) {
  const Icon = MOOD_ICONS[mood];
  return (
    <p className="flex items-center gap-2 text-sm font-semibold">
      <Icon className="size-6" />
      {MOODS[mood].label}
    </p>
  );
}

function EntryExcerpt({ excerpt: { title, answers, text } }: { excerpt: Excerpt }) {
  if (answers.length === 0 && !text) {
    return title ? null : <p className="text-muted-foreground">Page blanche</p>;
  }
  return (
    <div className="space-y-2 font-display text-lg/7 wrap-anywhere italic">
      {answers.length > 0 && (
        <ol className="space-y-1">
          {answers.map((answer, index) => (
            <li key={index} className="flex gap-2">
              <span aria-hidden="true">{index + 1}.</span>
              <span className="line-clamp-2 min-w-0">{answer}</span>
            </li>
          ))}
        </ol>
      )}
      {text && <p className="line-clamp-3">{text}</p>}
    </div>
  );
}
