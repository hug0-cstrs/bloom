import {
  addLocalDays,
  addLocalMonths,
  formatDayMonthFr,
  formatLongFr,
  formatMonthFr,
  isLocalDate,
  monthDays,
  weekDays,
  type LocalDate,
} from "@/lib/dates";

export const VIEWS = ["jour", "semaine", "mois"] as const;
export type View = (typeof VIEWS)[number];

export const VIEW_LABELS: Record<View, string> = { jour: "Jour", semaine: "Semaine", mois: "Mois" };

export type Period = {
  view: View;
  /** Jour de référence, jamais dans le futur. */
  anchor: LocalDate;
  /** Jours de la période, futurs compris (une semaine en cours a encore des jours à venir). */
  days: LocalDate[];
  /** Jours déjà vécus : ceux qui comptent dans les moyennes. */
  past: LocalDate[];
  label: string;
  previous: LocalDate;
  /** `null` : la période suivante est encore à venir. */
  next: LocalDate | null;
  isCurrent: boolean;
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function dayLabel(date: LocalDate, today: LocalDate): string {
  if (date === today) return "Aujourd'hui";
  if (date === addLocalDays(today, -1)) return "Hier";
  return capitalize(formatLongFr(date));
}

/**
 * Lit la vue et le jour demandés dans l'adresse. Un paramètre inconnu, invalide ou dans le
 * futur retombe sur la semaine en cours.
 */
export function readPeriod(
  params: { vue?: string | string[]; jour?: string | string[] },
  today: LocalDate,
): Period {
  const view = VIEWS.find((item) => item === params.vue) ?? "semaine";
  const asked = typeof params.jour === "string" && isLocalDate(params.jour) ? params.jour : today;
  return periodOf(view, asked > today ? today : asked, today);
}

export function periodOf(view: View, anchor: LocalDate, today: LocalDate): Period {
  const days =
    view === "jour" ? [anchor] : view === "semaine" ? weekDays(anchor) : monthDays(anchor);
  const first = days[0]!;
  const step = (amount: number) =>
    view === "jour"
      ? addLocalDays(anchor, amount)
      : view === "semaine"
        ? addLocalDays(anchor, amount * 7)
        : addLocalMonths(anchor, amount);
  const following = step(1);
  const nextFirst =
    view === "jour"
      ? following
      : view === "semaine"
        ? weekDays(following)[0]!
        : monthDays(following)[0]!;
  return {
    view,
    anchor,
    days,
    past: days.filter((day) => day <= today),
    label:
      view === "jour"
        ? dayLabel(anchor, today)
        : view === "semaine"
          ? `Semaine du ${formatDayMonthFr(first)}`
          : capitalize(formatMonthFr(anchor)),
    previous: step(-1),
    // Une période suivante commencée s'ouvre sur aujourd'hui, jamais au-delà.
    next: nextFirst > today ? null : following > today ? today : following,
    isCurrent: days.includes(today),
  };
}

/** Adresse d'une période : la semaine en cours garde l'adresse nue. */
export function periodHref(view: View, anchor: LocalDate, today: LocalDate): string {
  const params = new URLSearchParams();
  if (view !== "semaine") params.set("vue", view);
  if (anchor !== today) params.set("jour", anchor);
  const query = params.toString();
  return query ? `/suivi?${query}` : "/suivi";
}
