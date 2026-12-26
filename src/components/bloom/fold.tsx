import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Partie secondaire d'un écran, repliée derrière son titre. */
export function Fold({
  title,
  open,
  children,
}: {
  title: string;
  /** Ouverte au départ. Ne doit plus changer ensuite. */
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group" open={open}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-xl text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
