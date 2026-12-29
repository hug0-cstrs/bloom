import { cn } from "cn";
import { useId, type CSSProperties } from "react";

const CENTER = 24;
const RADIUS = 22;

/**
 * Lune telle qu'elle est dans le ciel : la limite entre l'ombre et la lumière est une
 * demi-ellipse, aplatie selon la part éclairée. La lumière glisse depuis le bord au chargement.
 */
export function MoonPhase({
  illumination,
  waxing,
  label,
  still = false,
  className,
}: {
  /** Part éclairée du disque, de 0 à 1. */
  illumination: number;
  waxing: boolean;
  /** Nom de la phase. À omettre quand il est déjà écrit à côté. */
  label?: string;
  /** Sans l'arrivée de la lumière : pour les petites lunes d'un calendrier. */
  still?: boolean;
  className?: string;
}) {
  const id = useId();

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn("size-14 shrink-0", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        <clipPath id={`${id}-lit`}>
          <path d={litPath(illumination, waxing)} />
        </clipPath>
        <radialGradient id={`${id}-glow`} cx="0.45" cy="0.4" r="0.65">
          <stop offset="0.5" className="[stop-color:var(--moon)]" />
          <stop offset="1" className="[stop-color:var(--gold)]" />
        </radialGradient>
      </defs>
      <circle cx={CENTER} cy={CENTER} r={RADIUS} className="fill-foreground/15" />
      <g clipPath={`url(#${id}-lit)`}>
        <g
          className={still ? undefined : "animate-moonlight"}
          style={{ "--moonlight-from": waxing ? "48px" : "-48px" } as CSSProperties}
        >
          <circle cx={CENTER} cy={CENTER} r={RADIUS} fill={`url(#${id}-glow)`} />
          <g className="fill-gold/25">
            <circle cx="30" cy="15" r="3.5" />
            <circle cx="34" cy="28" r="2.5" />
            <circle cx="17" cy="19" r="2.5" />
            <circle cx="21" cy="34" r="4" />
          </g>
        </g>
      </g>
      <circle cx={CENTER} cy={CENTER} r={RADIUS} className="stroke-foreground/50" />
    </svg>
  );
}

function litPath(illumination: number, waxing: boolean): string {
  const top = `${CENTER} ${CENTER - RADIUS}`;
  const bottom = `${CENTER} ${CENTER + RADIUS}`;
  const terminator = (RADIUS * Math.abs(1 - 2 * illumination)).toFixed(2);
  const limbSweep = waxing ? 1 : 0;
  const terminatorSweep = illumination > 0.5 === waxing ? 1 : 0;
  return [
    `M${top}`,
    `A${RADIUS} ${RADIUS} 0 0 ${limbSweep} ${bottom}`,
    `A${terminator} ${RADIUS} 0 0 ${terminatorSweep} ${top}Z`,
  ].join("");
}
