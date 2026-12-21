import { cn } from "cn";

/**
 * Barres arrondies, sans grille : un repère visuel, jamais la seule source. Le résumé textuel
 * `summary` est lu par les lecteurs d'écran ; l'appelant affiche le sien.
 * Une valeur `null` ou nulle (rien de noté, ou jour à venir) laisse un petit trait.
 */
export function BarChart({
  values,
  labels,
  summary,
  max,
  highlight,
  goal,
  className,
}: {
  values: (number | null)[];
  /** Une étiquette par barre ; vide pour n'en montrer que certaines. */
  labels: string[];
  summary: string;
  /** Haut de l'échelle ; par défaut, la plus grande valeur. */
  max?: number;
  /** Barre mise en avant, par exemple le jour affiché. */
  highlight?: number;
  /** Trait discret de l'objectif. */
  goal?: number;
  className?: string;
}) {
  const top = Math.max(max ?? 0, goal ?? 0, ...values.map((value) => value ?? 0), 1);
  const count = values.length;
  const slot = 100 / count;
  const width = Math.min(slot * 0.62, 9);
  const height = 60;

  return (
    <figure className={cn("min-w-0", className)}>
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-20 w-full overflow-visible"
      >
        {goal !== undefined && (
          <line
            x1="0"
            x2="100"
            y1={height - (goal / top) * height}
            y2={height - (goal / top) * height}
            vectorEffect="non-scaling-stroke"
            strokeDasharray="3 4"
            className="stroke-foreground/25"
          />
        )}
        {values.map((value, index) => {
          const x = index * slot + (slot - width) / 2;
          const empty = value === null || value === 0;
          const barHeight = empty ? 3 : Math.max((value / top) * height, 3);
          return (
            <rect
              key={index}
              x={x}
              y={height - barHeight}
              width={width}
              height={barHeight}
              rx={Math.min(width / 2, 4)}
              className={cn(
                empty
                  ? "fill-foreground/10"
                  : index === highlight
                    ? "fill-orchid"
                    : "fill-lavender",
              )}
            />
          );
        })}
      </svg>
      {labels.some(Boolean) && (
        <div
          aria-hidden="true"
          className="mt-1.5 grid text-center text-xs font-semibold text-muted-foreground"
          style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
        >
          {labels.map((label, index) => (
            <span key={index} className={cn(index === highlight && "text-foreground")}>
              {label}
            </span>
          ))}
        </div>
      )}
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );
}
