import { cn } from "cn";
import Link from "next/link";

const COLUMNS = { 2: "grid-cols-2", 3: "grid-cols-3" } as const;

/** Onglets qui changent d'adresse : une pilule de verre, l'écran ouvert ressort. */
export function SegmentNav({
  label,
  items,
  className,
}: {
  label: string;
  items: { href: string; label: string; current: boolean }[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ul
        className={cn(
          "grid rounded-full bg-glass p-1 shadow-soft backdrop-blur-xl",
          COLUMNS[items.length as keyof typeof COLUMNS],
        )}
      >
        {items.map(({ href, label: text, current }) => (
          <li key={text}>
            <Link
              href={href}
              aria-current={current ? "page" : undefined}
              className="grid min-h-11 place-items-center rounded-full text-[0.9375rem] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-soft"
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
