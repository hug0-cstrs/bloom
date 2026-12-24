import { cn } from "cn";

const TEXT = "font-display text-lg/8 italic whitespace-pre-wrap wrap-anywhere";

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
}) {
  return (
    <div className={cn("grid grid-cols-1", className)}>
      <div aria-hidden="true" className={cn(TEXT, inset, "invisible [grid-area:1/1]")}>
        {`${value || placeholder}\u200B`}
      </div>
      <textarea
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        readOnly={readOnly}
        rows={1}
        className={cn(
          TEXT,
          inset,
          "size-full resize-none overflow-hidden bg-transparent caret-gold outline-none [grid-area:1/1] placeholder:text-muted-foreground",
        )}
      />
    </div>
  );
}
