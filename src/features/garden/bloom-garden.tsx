import { cn } from "cn";
import { Illustration } from "@/components/bloom/illustration";
import { SparkleIcon } from "@/components/bloom/icons";
import { isoDow, WEEKDAYS } from "@/lib/dates";
import { flowerLabel, weekLabel, type Flower, type GardenWeek } from "./logic";

/** Trois fleurs des champs : nombre de pétales, contour d'un pétale, nervure. */
const SHAPES = {
  anemone: {
    count: 6,
    petal: "M0 -3 C-9 -7 -9 -19 0 -19 C9 -19 9 -7 0 -3 Z",
    vein: "M0 -8 V-13",
    heart: 4.4,
  },
  daisy: {
    count: 10,
    petal: "M0 -4 C-4.6 -8 -4.4 -19 0 -20 C4.4 -19 4.6 -8 0 -4 Z",
    vein: "M0 -9 V-15",
    heart: 5,
  },
  star: {
    count: 5,
    petal: "M0 -2 C-11 -7 -9 -14 0 -21 C9 -14 11 -7 0 -2 Z",
    vein: "M0 -6 V-15",
    heart: 3.4,
  },
} as const;

/** Une fleur par jour : espèce, pétales (deux teintes en alternance), cœur, hauteur de tige. */
const SPECIES = [
  { shape: "anemone", petals: ["fill-orchid", "fill-(--moon)"], heart: "fill-gold", top: 26 },
  { shape: "star", petals: ["fill-gold", "fill-gold"], heart: "fill-(--moon)", top: 20 },
  { shape: "daisy", petals: ["fill-(--moon)", "fill-(--moon)"], heart: "fill-gold", top: 29 },
  { shape: "star", petals: ["fill-orchid", "fill-orchid"], heart: "fill-gold", top: 21 },
  { shape: "anemone", petals: ["fill-mist", "fill-(--moon)"], heart: "fill-orchid", top: 27 },
  { shape: "daisy", petals: ["fill-orchid", "fill-(--moon)"], heart: "fill-gold", top: 21 },
  { shape: "star", petals: ["fill-mist", "fill-mist"], heart: "fill-gold", top: 26 },
] as const;

/** Aquarelle de la semaine et ses 7 fleurs, qui éclosent une à une. */
export function BloomGarden({ week }: { week: GardenWeek }) {
  return (
    <div className="relative aspect-[7/8] overflow-hidden rounded-3xl border border-border/60 bg-card shadow-soft">
      {/* La nuit a son propre jardin. L'image cachée n'est pas téléchargée. */}
      <Illustration
        name="jardin-semaine"
        className="absolute inset-0 h-full object-cover object-bottom dark:hidden"
      />
      <Illustration
        name="jardin-nocturne"
        sizes="(min-width: 480px) 860px, 180vw"
        className="absolute inset-0 hidden h-full object-cover object-[30%_50%] dark:block"
      />
      <Butterfly className="top-[19%] right-[36%] w-6 fill-orchid" />
      <Butterfly className="top-[40%] right-[24%] w-4 fill-gold [animation-delay:-5s]" />

      {/* Brume légère : les fleurs se détachent de la prairie. */}
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-card/70 to-transparent" />

      <p className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-semibold text-card-foreground shadow-soft">
        <SparkleIcon className="size-4 fill-gold text-gold" />
        {weekLabel(week)}
      </p>

      <FlowerRow flowers={week.flowers} className="absolute inset-x-2 bottom-3" />
    </div>
  );
}

/** Les 7 fleurs, du lundi au dimanche. */
export function FlowerRow({ flowers, className }: { flowers: Flower[]; className?: string }) {
  return (
    <ul aria-label="Les fleurs de la semaine" className={cn("flex", className)}>
      {flowers.map((flower, index) => (
        <FlowerDay key={flower.date} flower={flower} index={index} />
      ))}
    </ul>
  );
}

function FlowerDay({ flower, index }: { flower: Flower; index: number }) {
  const { name } = WEEKDAYS[isoDow(flower.date) - 1]!;
  return (
    <li className="relative flex min-w-0 flex-1 flex-col items-center">
      <FlowerDrawing state={flower.state} index={index} />
      <span
        aria-hidden="true"
        className={cn(
          "rounded-full px-1.5 py-0.5 text-xs/5 font-semibold capitalize shadow-soft min-[360px]:px-2",
          flower.isToday ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground",
          flower.state === "future" && "font-medium text-muted-foreground",
        )}
      >
        {name.slice(0, 3)}
      </span>
      <span className="sr-only">
        {name} : {flowerLabel(flower)}
      </span>
    </li>
  );
}

function FlowerDrawing({ state, index }: { state: Flower["state"]; index: number }) {
  const { shape, petals, heart, top } = SPECIES[index % SPECIES.length]!;
  const { count, petal, vein, heart: heartSize } = SHAPES[shape];
  const bend = index % 2 === 0 ? 3 : -3;
  const open = state === "bloom";
  const delay = `${200 + index * 110}ms`;
  return (
    <svg
      viewBox="0 0 48 104"
      aria-hidden="true"
      className="-mb-1 h-26 w-full max-w-14 overflow-visible stroke-foreground"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={`M24 104 C${24 + bend} 84 ${24 - bend} 60 24 ${top + 8}`} className="fill-none" />
      <path d="M24 86 C15 85 11 79 10 72 C18 73 23 78 24 86 Z" className="fill-accent" />
      <path d="M24 74 C32 73 36 68 37 61 C29 62 25 67 24 74 Z" className="fill-accent" />
      <g transform={`translate(24 ${top})`}>
        {/* Le bouton s'efface pendant que sa fleur s'ouvre : jamais une tige sans tête. */}
        <g className={cn(open && "animate-bud-away")} style={{ animationDelay: delay }}>
          <path d="M0 -12 C7 -5 7 5 0 10 C-7 5 -7 -5 0 -12 Z" className={petals[0]} />
          <path d="M0 -8 V2" className="fill-none opacity-40" strokeWidth="0.8" />
          <path
            d="M-5.6 3 C-5 9 -2 11 0 12 C2 11 5 9 5.6 3 C3 7 -3 7 -5.6 3 Z"
            className="fill-accent"
          />
        </g>
        {open && (
          <g
            className="origin-center animate-bloom [transform-box:fill-box]"
            style={{ animationDelay: delay }}
          >
            {Array.from({ length: count }, (_, i) => (
              <g key={i} transform={`rotate(${(i * 360) / count})`}>
                <path d={petal} className={petals[i % 2]} />
                <path d={vein} className="fill-none opacity-40" strokeWidth="0.8" />
              </g>
            ))}
            <circle r={heartSize} className={heart} />
          </g>
        )}
      </g>
    </svg>
  );
}

function Butterfly({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 18"
      aria-hidden="true"
      className={cn("absolute animate-flutter stroke-foreground will-change-transform", className)}
      strokeWidth="1"
      strokeLinejoin="round"
    >
      <path d="M12 8 C8 1 2 0 1 3 C0 7 5 10 12 9 C6 10 5 15 8 16 C11 17 12 12 12 9 Z" />
      <path d="M12 8 C16 1 22 0 23 3 C24 7 19 10 12 9 C18 10 19 15 16 16 C13 17 12 12 12 9 Z" />
      <path d="M12 6 V13" className="fill-none" strokeLinecap="round" strokeWidth="1.4" />
    </svg>
  );
}
