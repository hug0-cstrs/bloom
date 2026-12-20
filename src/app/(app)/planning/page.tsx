import type { Metadata } from "next";
import { Suspense } from "react";
import { Planning, PlanningSkeleton } from "@/features/planning/planning";
import { RefreshOnReturn } from "@/features/today/refresh-on-return";

export const metadata: Metadata = { title: "Planning" };

export default function PlanningPage({ searchParams }: PageProps<"/planning">) {
  return (
    <>
      <RefreshOnReturn />
      <Suspense fallback={<PlanningSkeleton />}>
        <Planning searchParams={searchParams} />
      </Suspense>
    </>
  );
}
