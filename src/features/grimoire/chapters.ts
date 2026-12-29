import type { ComponentType } from "react";
import { SproutIcon, SunIcon, WandSparklesIcon } from "lucide-react";
import { CandleIcon, ConstellationIcon, CrystalIcon, TarotIcon } from "@/components/bloom/icons";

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
  astrologie: {
    title: "Astrologie",
    intro: "Douze signes pour se raconter, sans horoscope",
    unit: "signe",
    icon: ConstellationIcon,
    tint: "sky",
  },
  tarot: {
    title: "Tarot",
    intro: "Vingt-deux images pour réfléchir, pas pour prédire",
    unit: "carte",
    icon: TarotIcon,
    tint: "gold",
  },
} as const satisfies Record<string, Chapter>;

export type ChapterSlug = keyof typeof CHAPTERS;

/** Dégradé et liseré des cartes, comme sur la maquette ; pastille de l'icône ; fond discret. */
export const TINTS: Record<Tint, { card: string; badge: string; soft: string }> = {
  orchid: {
    card: "border-l-orchid from-orchid/35",
    badge: "bg-orchid text-orchid-foreground",
    soft: "bg-orchid/25",
  },
  lavender: {
    card: "border-l-orchid/60 from-lavender",
    badge: "bg-card text-card-foreground",
    soft: "bg-lavender",
  },
  sky: { card: "border-l-sky from-sky/60", badge: "bg-sky text-foreground", soft: "bg-sky/60" },
  gold: {
    card: "border-l-gold from-gold/30",
    badge: "bg-gold text-gold-foreground",
    soft: "bg-gold/25",
  },
};
