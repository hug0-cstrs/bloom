import { cn } from "cn";

/** Place (en %) et taille de chaque lueur. Peu à gauche, où se lisent les titres, rien au centre. */
const LAYERS = [
  [
    [58, 14, 1],
    [82, 24, 1.4],
    [92, 50, 1],
    [38, 22, 0.9],
    [68, 60, 1.1],
    [12, 34, 0.8],
  ],
  [
    [71, 36, 1.2],
    [84, 42, 0.9],
    [88, 13, 1.1],
    [60, 78, 0.8],
    [26, 13, 1],
    [95, 74, 1.2],
    [6, 66, 0.7],
  ],
] as const;

/**
 * Lueurs d'ambiance derrière un en-tête : des étoiles qui scintillent en Nuit étoilée, du pollen en
 * Jardin enchanté, une poussière de lumière en Clair de lune. Le mouvement est dans `globals.css`.
 * Chaque calque est animé d'un bloc : deux boucles en tout, quel que soit le nombre de lueurs.
 */
export function Ambience({
  layers = 2,
  className,
}: {
  /** Un seul calque quand l'écran a déjà sa propre boucle, comme la flamme du minuteur. */
  layers?: 1 | 2;
  /** Position et dimensions. */
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute -z-10 overflow-hidden", className)}
    >
      {LAYERS.slice(0, layers).map((lights, layer) => (
        <span key={layer} data-ambience={layer} className="absolute inset-0">
          <svg className="size-full">
            {lights.map(([x, y, size], index) => (
              // Une lueur sur deux est dorée, les autres ont la couleur de la lune.
              <svg
                key={x}
                x={`${x}%`}
                y={`${y}%`}
                overflow="visible"
                className={index % 2 === 0 ? "fill-gold" : "fill-(--moon) garden:fill-gold"}
              >
                <circle r={5 * size} opacity="0.25" />
                <circle r={1.7 * size} className="dark:hidden" />
                <path
                  d="M0-6C.5-1.9 1.9-.5 6 0 1.9.5.5 1.9 0 6-.5 1.9-1.9.5-6 0-1.9-.5-.5-1.9 0-6Z"
                  transform={`scale(${size})`}
                  className="hidden dark:block"
                />
              </svg>
            ))}
          </svg>
        </span>
      ))}
    </div>
  );
}
