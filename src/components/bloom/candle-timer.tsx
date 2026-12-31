import { cn } from "cn";
import { useId } from "react";

/** Ce que la cire descend, dans le repère du dessin. Il reste toujours un bout de bougie. */
const MELT = 116;

/**
 * Bougie qui se consume pendant une étape. Un décor : le temps restant est toujours écrit à côté.
 * La cire ne rétrécit pas, elle descend derrière la soucoupe : son contour garde son épaisseur.
 */
export function CandleTimer({
  left,
  burning,
  className,
}: {
  /** Part du temps qui reste, de 1 à 0. À 0, la flamme s'éteint dans un filet de fumée. */
  left: number;
  /** Faux en pause : la flamme se fige avec le temps. */
  burning: boolean;
  className?: string;
}) {
  const id = useId();
  const lit = left > 0;
  const melted = {
    transform: `translateY(${((1 - Math.min(1, Math.max(0, left))) * MELT).toFixed(1)}px)`,
  };
  // Relie deux relevés du minuteur : la descente reste continue, même pour une étape d'une minute.
  const melting = "transition-transform duration-300 ease-linear";

  return (
    <svg
      viewBox="0 8 160 232"
      fill="none"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-lit={lit}
      className={cn("shrink-0 overflow-visible stroke-foreground", className)}
    >
      <defs>
        <clipPath id={`${id}-column`}>
          {/* Le bord extérieur du trait du bas : rien ne dépasse dans les coins. */}
          <path d="M48.75 0h62.5v204A13.25 13.25 0 0 1 98 217.25H62A13.25 13.25 0 0 1 48.75 204Z" />
        </clipPath>
        <linearGradient id={`${id}-wax`}>
          <stop offset="0.45" className="[stop-color:var(--moon)]" />
          <stop
            offset="1"
            className="[stop-color:color-mix(in_oklab,var(--moon)_84%,var(--lavender))]"
          />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop className="[stop-color:var(--gold)]" stopOpacity="0.6" />
          <stop offset="1" className="[stop-color:var(--gold)]" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className={melting} style={melted}>
        <circle
          cx="80"
          cy="48"
          r="46"
          stroke="none"
          fill={`url(#${id}-glow)`}
          className={cn("transition-opacity duration-500", !lit && "opacity-0")}
        />
      </g>

      <ellipse cx="80" cy="222" rx="66" ry="14" className="fill-card" />
      <ellipse cx="80" cy="220" rx="44" ry="7" stroke="none" className="fill-lavender" />

      <g clipPath={`url(#${id}-column)`}>
        <rect
          x="50"
          y="76"
          width="60"
          height="160"
          fill={`url(#${id}-wax)`}
          className={melting}
          style={melted}
        />
      </g>
      <path d="M50 204a12 12 0 0 0 12 12h36a12 12 0 0 0 12-12" />

      <g className={melting} style={melted}>
        <ellipse
          cx="80"
          cy="76"
          rx="30"
          ry="7"
          className="fill-[color-mix(in_oklab,var(--moon)_60%,var(--gold))]"
        />
        <path d="M80 76V62" />
        <g
          className={cn(
            "origin-bottom transition-[opacity,scale] duration-500 ease-soft [transform-box:fill-box]",
            !lit && "scale-50 opacity-0",
          )}
        >
          <g
            className={cn(
              "origin-bottom animate-flicker [transform-box:fill-box]",
              !burning && "[animation-play-state:paused]",
            )}
          >
            <path
              d="M80 26c8 12 13 18 13 26a13 13 0 0 1-26 0c0-8 5-14 13-26Z"
              className="fill-gold"
            />
            <path
              d="M80 42c4 6 6.5 9 6.5 13a6.5 6.5 0 0 1-13 0c0-4 2.5-7 6.5-13Z"
              stroke="none"
              className="fill-(--moon)"
            />
          </g>
        </g>
        {!lit && (
          <path
            d="M80 58c-7-9 7-15 0-25s5-13 1-21"
            className="animate-smoke stroke-muted-foreground"
          />
        )}
      </g>
    </svg>
  );
}
