import type { ComponentType } from "react";
import { SproutIcon, SunIcon, WandSparklesIcon } from "lucide-react";
import { CandleIcon, CrystalIcon } from "@/components/bloom/icons";

export type ChapterIcon = ComponentType<{ className?: string; strokeWidth?: number }>;
export type Tint = "orchid" | "lavender" | "sky" | "gold";

type Chapter = {
  title: string;
  /** Sous le titre du chapitre. */
  intro: string;
  /** « 12 fiches ». */
  unit: string;
  icon: ChapterIcon;
  tint: Tint;
};

/** Chapitres dans l'ordre de l'accueil. Un chapitre sans fiche ne s'affiche pas. */
export const CHAPTERS = {
  rituels: {
    title: "Rituels et intentions",
    intro: "De petits gestes pour marquer un moment",
    unit: "rituel",
    icon: CandleIcon,
    tint: "orchid",
  },
  "pierres-cristaux": {
    title: "Pierres et cristaux",
    intro: "Leurs légendes, leurs symboles et ce qu'en dit la science",
    unit: "fiche",
    icon: CrystalIcon,
    tint: "orchid",
  },
  plantes: {
    title: "Plantes et herboristerie",
    intro: "Ce qu'on raconte des plantes, et comment les approcher sans risque",
    unit: "planche",
    icon: SproutIcon,
    tint: "sky",
  },
  "magie-folklore": {
    title: "Magie et folklore",
    intro: "Des histoires qu'on se transmet depuis longtemps",
    unit: "récit",
    icon: WandSparklesIcon,
    tint: "gold",
  },
  "nature-saisons": {
    title: "Nature et saisons",
    intro: "Fêtes, solstices et cycles de l'année",
    unit: "fiche",
    icon: SunIcon,
    tint: "lavender",
  },
} as const satisfies Record<string, Chapter>;

export type ChapterSlug = keyof typeof CHAPTERS;

/** Dégradé et liseré, comme sur la maquette. */
export const TINTS: Record<Tint, { card: string; badge: string }> = {
  orchid: { card: "border-l-orchid from-orchid/35", badge: "bg-orchid text-orchid-foreground" },
  lavender: { card: "border-l-lavender from-lavender", badge: "bg-lavender text-foreground" },
  sky: { card: "border-l-sky from-sky/60", badge: "bg-sky text-foreground" },
  gold: { card: "border-l-gold from-gold/30", badge: "bg-gold text-gold-foreground" },
};
