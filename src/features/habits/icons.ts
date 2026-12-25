import {
  AppleIcon,
  BedIcon,
  BookOpenIcon,
  BrainIcon,
  DumbbellIcon,
  FlowerIcon,
  FootprintsIcon,
  GlassWaterIcon,
  HeartIcon,
  LeafIcon,
  MoonIcon,
  PenLineIcon,
  SparklesIcon,
  SproutIcon,
  SunIcon,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import { createElement } from "react";

/** Icônes proposées, par nom enregistré dans `habits.icon`. */
export const HABIT_ICONS = {
  "glass-water": { icon: GlassWaterIcon, label: "Verre d'eau" },
  "book-open": { icon: BookOpenIcon, label: "Livre" },
  sparkles: { icon: SparklesIcon, label: "Étincelles" },
  dumbbell: { icon: DumbbellIcon, label: "Haltère" },
  footprints: { icon: FootprintsIcon, label: "Pas" },
  moon: { icon: MoonIcon, label: "Lune" },
  sun: { icon: SunIcon, label: "Soleil" },
  bed: { icon: BedIcon, label: "Lit" },
  heart: { icon: HeartIcon, label: "Cœur" },
  brain: { icon: BrainIcon, label: "Esprit" },
  "pen-line": { icon: PenLineIcon, label: "Plume" },
  apple: { icon: AppleIcon, label: "Pomme" },
  leaf: { icon: LeafIcon, label: "Feuille" },
  flower: { icon: FlowerIcon, label: "Fleur" },
  sprout: { icon: SproutIcon, label: "Pousse" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export type HabitIconName = keyof typeof HABIT_ICONS;
export const ICON_NAMES = Object.keys(HABIT_ICONS) as HabitIconName[];

export function isIconName(name: string | null): name is HabitIconName {
  return name !== null && Object.hasOwn(HABIT_ICONS, name);
}

/** Icône d'une habitude, décorative ; une pousse si le nom est inconnu. */
export function HabitIcon({ icon: name, ...props }: { icon: string | null } & LucideProps) {
  const svg = isIconName(name) ? HABIT_ICONS[name].icon : SproutIcon;
  return createElement(svg, { "aria-hidden": true, strokeWidth: 1.5, ...props });
}

/**
 * Couleurs d'habitude : des noms de token, jamais de valeur en dur. `garden` : le nom de la
 * teinte en Jardin enchanté, quand elle n'est plus la même.
 */
export const HABIT_COLORS = [
  { name: "sky", label: "Ciel", garden: "Sable", className: "bg-sky" },
  { name: "lavender", label: "Lavande", garden: null, className: "bg-lavender" },
  { name: "orchid", label: "Orchidée", garden: "Rose", className: "bg-orchid" },
  { name: "gold", label: "Or", garden: null, className: "bg-gold" },
] as const;
export type HabitColor = (typeof HABIT_COLORS)[number]["name"];
