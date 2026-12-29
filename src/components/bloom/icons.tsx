import type { ComponentProps } from "react";
import { cn } from "cn";

type IconProps = ComponentProps<"svg">;

// Les six météos s'animent sous un élément `data-alive`, pour l'icône choisie seulement.

/** Décoratives par défaut : le libellé est porté par le bouton ou le texte voisin. */
function Icon({ className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-6 shrink-0", className)}
      {...props}
    />
  );
}

const CLOUD = "M7.2 18.5a4.2 4.2 0 0 1-.5-8.37 5.6 5.6 0 0 1 10.7 1.3 3.6 3.6 0 0 1-.6 7.07Z";
const HIGH_CLOUD = "M7.2 15a4.2 4.2 0 0 1-.5-8.37 5.6 5.6 0 0 1 10.7 1.3 3.6 3.6 0 0 1-.6 7.07Z";

export function SparkleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3c.7 5.2 3.8 8.3 9 9-5.2.7-8.3 3.8-9 9-.7-5.2-3.8-8.3-9-9 5.2-.7 8.3-3.8 9-9Z" />
    </Icon>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14.5 3.5a8.7 8.7 0 1 0 6 11.8A7.4 7.4 0 0 1 14.5 3.5Z" className="fill-lavender" />
      <path d="M18.5 5.2v2.6M17.2 6.5h2.6" />
    </Icon>
  );
}

export function CandleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 2.5c1.7 1.9 2.4 3 2.4 4.1a2.4 2.4 0 0 1-4.8 0c0-1.1.7-2.2 2.4-4.1Z"
        className="fill-gold"
      />
      <path d="M12 9v2M9 19.5V12a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v7.5" />
      <path d="M9 13.2c.9 0 1 2 1.8 2s.8-1.2 1.6-1.2" />
      <path d="M5 19.5h14c-.4 1.3-1.5 2-3 2H8c-1.5 0-2.6-.7-3-2Z" />
    </Icon>
  );
}

export function CrystalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2.5 16 8v9l-4 4.5L8 17V8Z" className="fill-orchid/50" />
      <path d="m8 8 4 2 4-2M12 10v11.5M8 12.5l-3 2v4l4.2 1M16 12.5l3 2v4l-4.2 1" />
    </Icon>
  );
}

export function TarotIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 5.5 5 6.4a1.5 1.5 0 0 0-1 1.9l3 10.4a1.5 1.5 0 0 0 1.5 1.1" />
      <rect x="8.5" y="3" width="11.5" height="18" rx="1.8" className="fill-lavender" />
      <path d="M14.25 8.2c.35 2.4 1.4 3.45 3.3 3.8-1.9.35-2.95 1.4-3.3 3.8-.35-2.4-1.4-3.45-3.3-3.8 1.9-.35 2.95-1.4 3.3-3.8Z" />
    </Icon>
  );
}

/** Étoile des vents, au dos des cartes. */
export function CompassIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8" strokeDasharray="1 1.5" />
      <path
        d="M12 2.5 13.6 10.4 21.5 12 13.6 13.6 12 21.5 10.4 13.6 2.5 12 10.4 10.4Z"
        className="fill-current"
      />
      <circle cx="12" cy="12" r="1.4" className="fill-card" stroke="none" />
    </Icon>
  );
}

const STARS = {
  Soleil: "M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM12 12h.01",
  Lune: "M15.5 4a8.5 8.5 0 1 0 0 16 10.5 10.5 0 0 1 0-16Z",
  Mercure:
    "M15.8 11a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0ZM8.2 3.4a3.8 3.8 0 0 0 7.6 0M12 14.8V21M9 18h6",
  Vénus: "M16.8 8.2a4.8 4.8 0 1 1-9.6 0 4.8 4.8 0 0 1 9.6 0ZM12 13v8M8.8 17.2h6.4",
  Mars: "M15.5 14a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM13.9 10.1 20 4M15.4 4H20v4.6",
  Jupiter: "M6 7.2C6.6 4.6 11 4 11 7.8c0 3.2-2.4 5.6-5.4 7.9H18.4M15.2 4v16",
  Saturne:
    "M9 3.5V17M6 6.6h6.4M9 11.6c1.2-2.4 6.2-2.9 6.4.7.2 2.6-2.6 3.6-2.5 5.9.1 2.2 2.4 2.7 3.6 1.2",
};

/** Glyphe traditionnel d'un des sept astres visibles à l'œil nu. */
export function StarGlyph({ star, ...props }: IconProps & { star: keyof typeof STARS }) {
  return (
    <Icon {...props}>
      <path d={STARS[star]} />
    </Icon>
  );
}

export function ConstellationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5.2 17.6 4-6.3M11.3 10.6l3.6 2.6M16.6 13l2.4-6.1" />
      <g fill="currentColor">
        <circle cx="4.5" cy="18.8" r="1.4" />
        <circle cx="10" cy="10" r="1.4" />
        <circle cx="16" cy="14.2" r="1.4" />
        <circle cx="19.5" cy="5.6" r="1.4" />
      </g>
    </Icon>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4.2" className="fill-gold/60" />
      <path
        d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"
        className="origin-center in-data-alive:animate-sunrays"
      />
    </Icon>
  );
}

export function ClearingIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8" cy="8" r="4" className="fill-gold/60" />
      <path
        d="M9.2 19.5a3.8 3.8 0 0 1-.4-7.58 5 5 0 0 1 9.5 1.2 3.2 3.2 0 0 1-.5 6.38Z"
        className="fill-sky in-data-alive:animate-drift"
      />
    </Icon>
  );
}

export function CloudyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d={CLOUD} className="fill-sky in-data-alive:animate-drift" />
    </Icon>
  );
}

export function RainIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d={HIGH_CLOUD} className="fill-sky" />
      <path
        d="m8.5 18-.9 2.5M12.3 18l-.9 2.5M16.1 18l-.9 2.5"
        className="in-data-alive:animate-rainfall"
      />
    </Icon>
  );
}

export function StormIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d={HIGH_CLOUD} className="fill-mist/60" />
      <path
        d="m12.6 11.5-2.8 4.6h3.6l-2 5.4 5-6.9H13l1.6-3.1Z"
        strokeWidth={1.2}
        className="fill-gold in-data-alive:animate-lightning"
      />
    </Icon>
  );
}

export function RainbowIcon(props: IconProps) {
  return (
    <Icon strokeWidth={2} {...props}>
      <path d="M3 18a9 9 0 0 1 18 0" className="stroke-orchid in-data-alive:animate-shimmer" />
      <path
        d="M6.2 18a5.8 5.8 0 0 1 11.6 0"
        className="stroke-gold [animation-delay:300ms] in-data-alive:animate-shimmer"
      />
      <path
        d="M9.4 18a2.6 2.6 0 0 1 5.2 0"
        className="stroke-mist [animation-delay:600ms] in-data-alive:animate-shimmer"
      />
    </Icon>
  );
}
