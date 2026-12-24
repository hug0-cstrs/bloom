import { cn } from "cn";

const WRAP = "whitespace-pre-wrap wrap-anywhere";

/**
 * Champ qui grandit avec le texte. Un double invisible donne la hauteur : `field-sizing` manque
 * encore à beaucoup d'iPhone, et mesurer à chaque frappe ferait sauter la page.
 */
export function PaperField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  readOnly,
  className,
  inset,
  font = "font-display text-lg/8 italic",
  singleLine = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength: number;
  readOnly?: boolean;
  className?: string;
  /** Marges intérieures, les mêmes pour le champ et son double. */
  inset?: string;
  /** Style du texte, le même pour le champ et son double. */
  font?: string;
  /** Le texte va à la ligne tout seul, mais Entrée ne fait rien. */
  singleLine?: boolean;
}) {
  return (
    <div className={cn("grid grid-cols-1", className)}>
      <div aria-hidden="true" className={cn(WRAP, font, inset, "invisible [grid-area:1/1]")}>
        {`${value || placeholder}\u200B`}
      </div>
      <textarea
        aria-label={label}
        value={value}
        onChange={({ target }) =>
          onChange(singleLine ? target.value.replace(/\s*\n\s*/g, " ") : target.value)
        }
        onKeyDown={(event) => {
          if (singleLine && event.key === "Enter") event.preventDefault();
        }}
        placeholder={placeholder}
        maxLength={maxLength}
        readOnly={readOnly}
        rows={1}
        className={cn(
          WRAP,
          font,
          inset,
          "size-full resize-none overflow-hidden bg-transparent caret-gold outline-none [grid-area:1/1] placeholder:text-muted-foreground",
        )}
      />
    </div>
  );
}
