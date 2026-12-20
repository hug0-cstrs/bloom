import { getProfile } from "@/features/profile/queries";
import { describeEvening, describeSky } from "./logic";
import { getForecast } from "./open-meteo";

/** Le ciel du moment, pour l'en-tête. À rendre sous `<Suspense>`. */
export async function CurrentSky() {
  const { city } = await getProfile();
  const forecast = city && (await getForecast(city.latitude, city.longitude));
  if (!forecast) return null;
  return (
    <>
      <span className="sr-only">Météo à {city.name} : </span>
      {describeSky(forecast)}
    </>
  );
}

/** Le ciel à l'heure où l'on regarde la lune. À rendre sous `<Suspense>`. */
export async function EveningSky({ at, fallback }: { at: Date; fallback: string }) {
  const { city } = await getProfile();
  const forecast = city && (await getForecast(city.latitude, city.longitude));
  return (forecast && describeEvening(forecast.clouds, at)) ?? fallback;
}
