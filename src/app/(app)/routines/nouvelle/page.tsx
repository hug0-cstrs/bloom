import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorSkeleton, NewRoutine } from "@/features/routines/routine-editor";

export const metadata: Metadata = { title: "Nouvelle routine" };

export default function NewRoutinePage({ searchParams }: PageProps<"/routines/nouvelle">) {
  return (
    <Suspense fallback={<EditorSkeleton title="Nouvelle routine" />}>
      <NewRoutine searchParams={searchParams} />
    </Suspense>
  );
}
