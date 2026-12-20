import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorSkeleton, EditRoutine } from "@/features/routines/routine-editor";

export const metadata: Metadata = { title: "Modifier la routine" };

export default function EditRoutinePage({ params }: PageProps<"/routines/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton title="Modifier la routine" />}>
      <EditRoutine params={params} />
    </Suspense>
  );
}
