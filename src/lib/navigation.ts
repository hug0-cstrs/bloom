import {
  BookOpenIcon,
  CalendarIcon,
  ClockIcon,
  HouseIcon,
  ImageIcon,
  MoonIcon,
  SettingsIcon,
  SparkleIcon,
  SunIcon,
  TrendingUpIcon,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

const TODAY = { href: "/", label: "Aujourd'hui", icon: SunIcon };
const PLANNING = { href: "/planning", label: "Planning", icon: CalendarIcon };
const ROUTINES = { href: "/routines", label: "Routines", icon: ClockIcon };
const TRACKING = { href: "/suivi", label: "Suivi", icon: TrendingUpIcon };
const JOURNAL = { href: "/journal", label: "Journal", icon: BookOpenIcon };
const HOME = { href: "/maison", label: "Maison", icon: HouseIcon };
const WORLDS = { href: "/univers", label: "Univers", icon: SparkleIcon };
const INSPIRATION = { href: "/inspiration", label: "Inspiration", icon: ImageIcon };
const GRIMOIRE = { href: "/grimoire", label: "Grimoire", icon: MoonIcon };
export const SETTINGS: NavItem = {
  href: "/profil",
  label: "Profil et réglages",
  icon: SettingsIcon,
};

/** Barre d'onglets : deux de chaque côté du ＋. */
export const TABS: NavItem[] = [TODAY, PLANNING, JOURNAL, GRIMOIRE];

/** Table des matières du desktop, sans les paramètres, rangés à part. */
export const SECTIONS: NavItem[] = [
  TODAY,
  PLANNING,
  ROUTINES,
  TRACKING,
  HOME,
  JOURNAL,
  WORLDS,
  INSPIRATION,
  GRIMOIRE,
];

/** Feuille « Mon espace » : ce que la barre d'onglets ne montre pas. */
export const MORE: NavItem[] = [ROUTINES, TRACKING, HOME, WORLDS, INSPIRATION, SETTINGS];

export function isActive(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
