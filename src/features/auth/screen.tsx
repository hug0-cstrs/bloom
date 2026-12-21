import { cn } from "cn";
import { ChevronLeftIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Illustration, type IllustrationName } from "@/components/bloom/illustration";
import { HEADER_FADE, PageBackdrop } from "@/components/bloom/layout";
import { buttonVariants } from "@/components/ui/button";

/** Cadre des écrans sans compte : aquarelle qui se fond dans la page, titre centré, contenu. */
export function AuthScreen({
  illustration,
  backHref,
  back,
  header,
  headerClassName,
  children,
}: {
  illustration?: IllustrationName;
  backHref?: string;
  /** Bouton retour calculé ailleurs (selon la page d'origine), à la place de `backHref`. */
  back?: ReactNode;
  header?: ReactNode;
  /** Hauteur laissée à l'image au-dessus du titre. */
  headerClassName?: string;
  children: ReactNode;
}) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-safe-8">
      <PageBackdrop />
      <header
        className={cn("relative flex flex-col items-center pb-6 text-center", headerClassName)}
      >
        {illustration && (
          <div
            aria-hidden="true"
            className={cn(
              "absolute -inset-x-5 -top-5 bottom-14 -z-10 dark:opacity-(--header-opacity)",
              HEADER_FADE,
            )}
          >
            <Illustration
              name={illustration}
              priority
              sizes="(min-width: 448px) 448px, 100vw"
              className="size-full object-cover object-top"
            />
          </div>
        )}
        {header}
      </header>
      {(back ?? backHref) && (
        <div className="absolute top-0 left-5 pt-safe-4">
          {back ?? (backHref && <BackButton href={backHref} />)}
        </div>
      )}
      {children}
    </main>
  );
}

export function BackButton({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Retour"
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "bg-glass shadow-soft backdrop-blur-xl",
      )}
    >
      <ChevronLeftIcon />
    </Link>
  );
}

/** Pastille ronde avec une icône, au-dessus d'un titre. */
export function Medallion({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "mx-auto flex size-16 items-center justify-center rounded-full bg-lavender text-foreground shadow-soft [&_svg]:size-7",
        className,
      )}
    >
      {children}
    </div>
  );
}
