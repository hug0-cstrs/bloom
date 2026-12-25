import { cn } from "cn";
import { CHIP, pickOne } from "@/components/bloom/choice";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HABIT_COLORS, type HabitColor } from "./icons";

/** Les quatre couleurs de Bloom, avec le nom qu'elles portent dans le thème affiché. */
export function ColorField({
  value,
  onChange,
}: {
  value: HabitColor;
  onChange: (color: HabitColor) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-sm font-semibold">Couleur</legend>
      <ToggleGroup
        value={[value]}
        onValueChange={pickOne(value, onChange)}
        className="flex w-full flex-wrap gap-2"
      >
        {HABIT_COLORS.map((item) => (
          <ToggleGroupItem key={item.name} value={item.name} className={cn(CHIP, "gap-2 pl-2")}>
            <span
              aria-hidden="true"
              className={cn("size-7 rounded-full border border-border/60", item.className)}
            />
            <span className={cn(item.garden && "garden:hidden")}>{item.label}</span>
            {item.garden && <span className="hidden garden:inline">{item.garden}</span>}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </fieldset>
  );
}
