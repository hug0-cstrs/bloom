import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export type Choice = { id: string; name: string };

export function toggled(chosen: ReadonlySet<string>, id: string, checked: boolean): Set<string> {
  const next = new Set(chosen);
  if (checked) next.add(id);
  else next.delete(id);
  return next;
}

/** Liste à cocher d'une feuille : tout le nom se touche. */
export function ChoiceList({
  title,
  choices,
  chosen,
  onToggle,
}: {
  title: string;
  choices: Choice[];
  chosen: ReadonlySet<string>;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const fieldId = useId();
  if (choices.length === 0) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{title}</legend>
      <ul className="mt-1 divide-y divide-border/60">
        {choices.map(({ id, name }) => (
          <li key={id} className="flex items-center gap-3">
            <label
              htmlFor={`${fieldId}-${id}`}
              className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center py-2 wrap-anywhere"
            >
              {name}
            </label>
            <Checkbox
              id={`${fieldId}-${id}`}
              checked={chosen.has(id)}
              onCheckedChange={(checked) => onToggle(id, checked)}
              className="size-6 rounded-sm after:-inset-2.75 data-checked:border-gold data-checked:bg-gold data-checked:text-gold-foreground dark:data-checked:bg-gold"
            />
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
