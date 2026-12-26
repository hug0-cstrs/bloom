import { cn } from "cn";
import { RotateCwIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { THE, type Noun } from "@/lib/images/limits";

export type TileStatus = "saved" | "sending" | "failed";

const FOCUS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

/** Vignette d'une image enregistrée, en route ou en échec. Elle remplit son conteneur (relatif). */
export function ImageTile({
  src,
  status,
  noun,
  number,
  disabled,
  lazy,
  onOpen,
  onRetry,
  onAbandon,
}: {
  src: string | null;
  status: TileStatus;
  noun: Noun;
  number: number;
  disabled?: boolean;
  /** Ne la charge qu'à l'approche de l'écran. */
  lazy?: boolean;
  onOpen: () => void;
  onRetry: () => void;
  onAbandon: () => void;
}) {
  const image = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- privée, déjà réduite : l'optimiseur n'a pas la session.
    <img
      src={src}
      alt=""
      loading={lazy ? "lazy" : undefined}
      decoding="async"
      className={cn("size-full object-cover", status !== "saved" && "opacity-50")}
    />
  ) : null;
  const frame = "size-full overflow-hidden rounded-2xl border border-border bg-muted shadow-soft";

  if (status === "sending") {
    return <div className={cn(frame, "motion-safe:animate-pulse")}>{image}</div>;
  }
  if (status === "failed") {
    return (
      <>
        <button
          type="button"
          aria-label={`Réessayer d'envoyer ${THE[noun]} ${number}`}
          disabled={disabled}
          onClick={onRetry}
          className={cn(frame, FOCUS, "relative block")}
        >
          {image}
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-11 place-items-center rounded-full bg-card shadow-soft">
              <RotateCwIcon aria-hidden="true" className="size-5" />
            </span>
          </span>
        </button>
        <Button
          variant="outline"
          size="icon-xs"
          aria-label={`Abandonner ${THE[noun]} ${number}`}
          disabled={disabled}
          onClick={onAbandon}
          className="absolute -top-2 -right-2 bg-card"
        >
          <XIcon />
        </Button>
      </>
    );
  }
  return (
    <button
      type="button"
      aria-label={`Agrandir ${THE[noun]} ${number}`}
      disabled={disabled}
      onClick={onOpen}
      className={cn(frame, FOCUS, "block")}
    >
      {image}
    </button>
  );
}
