import { cn } from "cn";
import { PencilIcon } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "./check-circle";

/** Ligne à cocher d'une liste : toute la ligne se touche, un crayon ouvre la modification. */
export function CheckRow({
  label,
  detail,
  checked,
  disabled = false,
  onCheck,
  onEdit,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  disabled?: boolean;
  onCheck: (checked: boolean) => void;
  /** Sans lui, pas de crayon. */
  onEdit?: () => void;
}) {
  const id = useId();
  return (
    <li className="flex items-center gap-1">
      <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
        <CheckCircle
          checked={checked}
          onCheckedChange={onCheck}
          disabled={disabled}
          aria-labelledby={id}
          aria-describedby={detail ? `${id}-detail` : undefined}
        />
        <span className="min-w-0 wrap-anywhere">
          <span id={id} className={cn(checked && "text-muted-foreground line-through")}>
            {label}
          </span>
          {detail && (
            <span id={`${id}-detail`} className="block text-sm text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
      </label>
      {onEdit && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Modifier : ${label}`}
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={onEdit}
          className="text-muted-foreground"
        >
          <PencilIcon aria-hidden="true" className="size-4" />
        </Button>
      )}
    </li>
  );
}
