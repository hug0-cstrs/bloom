import Link from "next/link";
import { EmptyState } from "@/components/bloom/layout";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      className="min-h-[70dvh] justify-center"
      illustration="jardin-nocturne"
      title="Ce sentier ne mène nulle part"
      description="La page a disparu, ou n'a jamais existé."
      action={
        <Link href="/" className={buttonVariants({ size: "lg" })}>
          Revenir à aujourd&apos;hui
        </Link>
      }
    />
  );
}
