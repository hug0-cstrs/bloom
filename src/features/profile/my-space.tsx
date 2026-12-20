import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getDeviceTheme } from "@/lib/theme-cookie";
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
  const [{ name, theme, city }, deviceTheme] = await Promise.all([getProfile(), getDeviceTheme()]);
  return (
    <MySpaceSheet
      name={name}
      theme={theme}
      themeOutdated={theme !== deviceTheme}
      city={city?.name ?? null}
    />
  );
}
