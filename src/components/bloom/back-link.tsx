import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

/** Retour à l'écran d'où l'on vient, au-dessus du titre (`overline` de `ScreenHeader`). */
export function BackLink({
  href,
  transitionTypes,
  children,
}: Pick<ComponentProps<typeof Link>, "href" | "transitionTypes" | "children">) {
  return (
    <Link
      href={href}
      transitionTypes={transitionTypes}
      className="-ml-3 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 pl-2 hover:bg-muted"
    >
      <ChevronLeftIcon aria-hidden="true" className="size-5" />
      {children}
    </Link>
  );
}
