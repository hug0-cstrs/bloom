import {
  CloudSunIcon,
  FlagIcon,
  GemIcon,
  MoonStarIcon,
  PenLineIcon,
  SparkleIcon,
  SproutIcon,
  type LucideIcon,
} from "lucide-react";
import { TarotIcon } from "@/components/bloom/icons";

/** Types proposés, dans l'ordre d'affichage. */
export const ENTRY_TYPE_IDS = [
  "note",
  "humeur",
  "gratitude",
  "confiance",
  "objectif",
  "reve",
  "intention",
  "tirage",
] as const;

export type EntryType = (typeof ENTRY_TYPE_IDS)[number];

export const ENTRY_TYPES: Record<
  EntryType,
  {
    label: string;
    icon: LucideIcon | typeof TarotIcon;
    /** Fond de l'étiquette. */
    tint: string;
    /** Début de phrase en haut de la page. */
    prompt: string;
    placeholder: string;
  }
> = {
  note: {
    label: "Note",
    icon: PenLineIcon,
    tint: "bg-muted",
    prompt: "Ce qui me traverse…",
    placeholder: "Écris comme ça vient",
  },
  humeur: {
    label: "Humeur",
    icon: CloudSunIcon,
    tint: "bg-sky",
    prompt: "Mon ciel du jour…",
    placeholder: "Ce qui a coloré ma journée",
  },
  gratitude: {
    label: "Gratitude",
    icon: SparkleIcon,
    tint: "bg-gold/25",
    prompt: "Trois choses qui me donnent envie de dire merci…",
    placeholder: "Et si j'en disais un peu plus",
  },
  confiance: {
    label: "Confiance",
    icon: GemIcon,
    tint: "bg-orchid/30",
    prompt: "Une chose que j'ai bien faite…",
    placeholder: "Même toute petite",
  },
  objectif: {
    label: "Objectif",
    icon: FlagIcon,
    tint: "bg-gold/25",
    prompt: "Ce vers quoi j'avance…",
    placeholder: "Mon prochain petit pas",
  },
  reve: {
    label: "Rêve",
    icon: MoonStarIcon,
    tint: "bg-lavender",
    prompt: "Cette nuit, j'ai rêvé…",
    placeholder: "Les images qui me restent",
  },
  intention: {
    label: "Intention",
    icon: SproutIcon,
    tint: "bg-sky",
    prompt: "Mon intention, en douceur…",
    placeholder: "Ce que j'ai envie de cultiver",
  },
  tirage: {
    label: "Tirage",
    icon: TarotIcon,
    tint: "bg-orchid/30",
    prompt: "Ce que cette carte me murmure…",
    placeholder: "Ce qu'elle éveille en moi",
  },
};

/** Exemples des trois champs de la gratitude. */
export const GRATITUDE_HINTS = [
  "Un instant doux de ma journée",
  "Quelqu'un qui m'a fait sourire",
  "Une petite victoire",
] as const;

export function toEntryType(value: unknown): EntryType {
  return ENTRY_TYPE_IDS.find((id) => id === value) ?? "note";
}
