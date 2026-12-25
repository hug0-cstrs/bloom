import type { LocalDate } from "@/lib/dates";

/** Une journée du jardin, telle que la base la juge (`garden_days`). */
export type GardenDay = { date: LocalDate; planned: number; met: number; bloomed: boolean };

/** `growing` : aujourd'hui, pas encore éclose. `rest` : aucune habitude prévue ce jour-là. */
export type FlowerState = "bloom" | "growing" | "bud" | "rest" | "future";
export type Flower = GardenDay & { state: FlowerState; isToday: boolean };

export type FlowerWeek = {
  flowers: Flower[];
  blooms: number;
  /** Habitudes tenues et prévues, sans les jours à venir. */
  met: number;
  planned: number;
};

export type GardenWeek = FlowerWeek & { today: Flower };

function flowerState(day: GardenDay, today: LocalDate): FlowerState {
  if (day.date > today) return "future";
  if (day.bloomed) return "bloom";
  if (day.planned === 0) return "rest";
  return day.date === today ? "growing" : "bud";
}

/** `days` : les 7 jours d'une semaine, celle de `today` ou une autre. */
export function flowerWeek(days: GardenDay[], today: LocalDate): FlowerWeek {
  const flowers = days.map((day) => ({
    ...day,
    state: flowerState(day, today),
    isToday: day.date === today,
  }));
  const past = flowers.filter((flower) => flower.date <= today);
  return {
    flowers,
    blooms: past.filter((flower) => flower.state === "bloom").length,
    met: past.reduce((sum, flower) => sum + flower.met, 0),
    planned: past.reduce((sum, flower) => sum + flower.planned, 0),
  };
}

/** `days` : les 7 jours de la semaine de `today`. */
export function gardenWeek(days: GardenDay[], today: LocalDate): GardenWeek {
  const week = flowerWeek(days, today);
  const current = week.flowers.find((flower) => flower.isToday);
  if (!current) throw new RangeError("The garden week must contain today");
  return { ...week, today: current };
}

/** « 5 jours éclos · 2 bourgeons » */
export function weekLabel({ blooms, flowers }: FlowerWeek): string {
  const buds = flowers.length - blooms;
  return [
    blooms > 0 && `${blooms} ${blooms > 1 ? "jours éclos" : "jour éclos"}`,
    buds > 0 && `${buds} ${buds > 1 ? "bourgeons" : "bourgeon"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** « 26 habitudes tenues sur 31 » */
export function keptHabits({ met, planned }: Pick<FlowerWeek, "met" | "planned">): string {
  return `${met} ${met > 1 ? "habitudes tenues" : "habitude tenue"} sur ${planned}`;
}

export function weekTitle(week: Pick<FlowerWeek, "met" | "planned">): string {
  if (week.met === 0) return "Cette semaine, tout peut encore fleurir";
  return `Cette semaine : ${keptHabits(week)}`;
}

/** Où en est la fleur du jour. La règle des 80 % est celle de la base, qui seule la fait éclore. */
export function todayLine({ today }: GardenWeek): string {
  if (today.state === "bloom") return "La fleur du jour est éclose.";
  if (today.state === "rest") return "Rien de prévu aujourd'hui : ton jardin se repose.";
  const missing = Math.max(Math.ceil((today.planned * 4) / 5) - today.met, 1);
  return `Encore ${missing} ${missing > 1 ? "habitudes" : "habitude"} et la fleur du jour s'ouvrira.`;
}

/** Ce que dit une fleur à un lecteur d'écran, après le nom du jour. */
export function flowerLabel({ state, met, planned, isToday }: Flower): string {
  const day = isToday ? "aujourd'hui, " : "";
  switch (state) {
    case "bloom":
      return `${day}fleur éclose`;
    case "growing":
    case "bud":
      return `${day}en bouton, ${met} sur ${planned}`;
    case "rest":
      return `${day}aucune habitude prévue`;
    case "future":
      return "à venir";
  }
}

export function bloomsThisWeek(blooms: number): string {
  if (blooms === 0) return "Ta première fleur de la semaine se prépare";
  return `${blooms} ${blooms > 1 ? "fleurs écloses" : "fleur éclose"} cette semaine`;
}
