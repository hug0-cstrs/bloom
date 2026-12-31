import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { WEEKDAYS } from "@/lib/dates";

/** Puce de choix : un toggle arrondi, plein quand il est actif. */
export const CHIP =
  "h-11 rounded-full border border-border bg-card px-4 text-[0.9375rem] hover:bg-muted aria-pressed:border-transparent aria-pressed:bg-primary aria-pressed:text-primary-foreground";

/** Un choix unique parmi des puces : toucher la puce active ne la retire pas. */
export const pickOne =
  <T extends string>(current: T, set: (value: T) => void) =>
  (value: string[]) => {
    const next = value.find((item) => item !== current) as T | undefined;
    if (next) set(next);
  };

/**
 * Champs de date et d'heure d'iOS : même largeur et même alignement que les autres. L'anneau reste
 * allumé quand le clavier passe sur le petit bouton à l'intérieur : lui seul a alors le focus.
 */
export const PICKER =
  "block appearance-none text-left focus-within:border-ring focus-within:ring-2 focus-within:ring-ring [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:leading-10";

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
