import type { Metadata } from "next";
import { Suspense } from "react";
import { Planning, PlanningSkeleton } from "@/features/planning/planning";

export const metadata: Metadata = { title: "Planning" };

export default function PlanningPage({ searchParams }: PageProps<"/planning">) {
  return (
    <>
      <Suspense fallback={<PlanningSkeleton />}>
        <Planning searchParams={searchParams} />
      </Suspense>
    </>
  );
}
