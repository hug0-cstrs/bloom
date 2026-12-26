import { Button } from "@/components/ui/button";

/**
 * Ce qui vient de se passer, en haut de l'écran, avec « Annuler » quand c'est possible.
 * Reste visible au défilement : on supprime souvent au milieu d'une longue liste.
 */
export function UndoNotice({
  text,
  spoken = text,
  pending = false,
  onUndo,
}: {
  /** `null` : rien à dire. */
  text: string | null;
  /** Pour les lecteurs d'écran, quand le texte change trop souvent. */
  spoken?: string | null;
  pending?: boolean;
  onUndo?: () => void;
}) {
  return (
    <>
      <div className="sticky top-0 z-10 pt-safe-2 empty:hidden">
        {text && (
          <div className="mb-4 flex min-h-13 items-center justify-between gap-3 rounded-full border border-border/60 bg-card py-1 pr-2 pl-5 text-sm shadow-soft">
            <p aria-hidden="true">{text}</p>
            {onUndo && (
              <Button variant="secondary" size="sm" disabled={pending} onClick={onUndo}>
                Annuler
              </Button>
            )}
          </div>
        )}
      </div>
      <p role="status" className="sr-only">
        {spoken}
      </p>
    </>
  );
}
