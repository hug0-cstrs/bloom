import { cn } from "cn";
import { ChevronRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";

/** Ligne de réglage : lien, bouton de feuille ou simple information. */
export const ROW = cn(
  "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left text-base transition-colors",
  "hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
);

export type RowContentProps = {
  icon?: LucideIcon;
  label: ReactNode;
  /** Sous le libellé, en plus petit. */
  detail?: ReactNode;
  /** À droite, avant le chevron. */
  value?: ReactNode;
  chevron?: boolean;
};

export function RowContent({ icon: Icon, label, detail, value, chevron = true }: RowContentProps) {
  return (
    <>
      {Icon && (
        <Icon
          aria-hidden="true"
          strokeWidth={1.5}
          className="size-5 shrink-0 text-muted-foreground"
        />
      )}
      <span className="min-w-0 flex-1">
        <span className="block">{label}</span>
        {detail && <span className="block truncate text-sm text-muted-foreground">{detail}</span>}
      </span>
      {value != null && value !== "" && (
        <span className="max-w-[45%] truncate text-sm text-muted-foreground">{value}</span>
      )}
      {chevron && (
        <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      )}
    </>
  );
}

export function SettingsSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="px-1 type-overline text-muted-foreground">
        {title}
      </h2>
      <BloomCard className="overflow-hidden p-0">
        <ul className="divide-y divide-border">{children}</ul>
      </BloomCard>
    </section>
  );
}

export function LinkRow({ href, ...content }: RowContentProps & { href: string }) {
  return (
    <li>
      <Link href={href} className={ROW}>
        <RowContent {...content} />
      </Link>
    </li>
  );
}

export function InfoRow(content: Omit<RowContentProps, "chevron">) {
  return (
    <li className={cn(ROW, "hover:bg-transparent")}>
      <RowContent {...content} chevron={false} />
    </li>
  );
}
