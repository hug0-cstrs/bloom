import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WEEKDAYS } from "@/lib/dates";

/** Puce de choix : un toggle arrondi, plein quand il est actif. */
export const CHIP =
  "h-11 rounded-full border border-border bg-card px-4 text-[0.9375rem] hover:bg-muted aria-pressed:border-transparent aria-pressed:bg-primary aria-pressed:text-primary-foreground";

/** Champs de date et d'heure d'iOS : même largeur et même alignement que les autres. */
export const PICKER =
  "block appearance-none text-left [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:leading-10";

/** Jours actifs, 1 = lundi. Aucun jour choisi : tous les jours. */
export function DaysField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string[];
  onChange: (days: string[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-semibold">Jours</legend>
      <ToggleGroup
        multiple
        value={value}
        onValueChange={onChange}
        aria-describedby={id}
        className="grid w-full grid-cols-7 gap-1"
      >
        {WEEKDAYS.map(({ day, short, name }) => (
          <ToggleGroupItem
            key={day}
            value={String(day)}
            className={`${CHIP} size-11 justify-self-center px-0`}
          >
            <span aria-hidden="true">{short}</span>
            <span className="sr-only">{name}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <p id={id} className="mt-2 text-sm text-muted-foreground">
        Aucun jour choisi : tous les jours.
      </p>
    </fieldset>
  );
}
