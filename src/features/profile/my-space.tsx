import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { serializeChoice } from "@/lib/theme-choice";
import { getDeviceChoice } from "@/lib/theme-cookie";
import { MySpaceSheet } from "./my-space-sheet";
import { getProfile } from "./queries";

/** Avatar des en-têtes d'écran, qui ouvre la feuille « Mon espace ». */
export function MySpace() {
  return (
    <Suspense fallback={<Skeleton className="size-11 rounded-full" />}>
      <Loaded />
    </Suspense>
  );
}

async function Loaded() {
  const [{ name, themeChoice, city }, device] = await Promise.all([
    getProfile(),
    getDeviceChoice(),
  ]);
  return (
    <MySpaceSheet
      name={name}
      choice={themeChoice}
      themeOutdated={serializeChoice(themeChoice) !== serializeChoice(device)}
      city={city?.name ?? null}
    />
  );
}
