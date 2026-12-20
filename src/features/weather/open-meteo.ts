import "server-only";
import { cacheLife } from "next/cache";
import type { z } from "zod";
import { logError } from "@/lib/log";
import { getJson } from "./get-json";
import { CitySearchResponse, ForecastResponse, type CityMatch, type Forecast } from "./schemas";

const SEARCH_TIMEOUT_MS = 8000;
const FORECAST_TIMEOUT_MS = 2500;

/**
 * Appel depuis le serveur : Open-Meteo ne voit ni l'adresse IP ni le compte de l'utilisatrice.
 */
async function read<Schema extends z.ZodType>(
  url: string,
  params: Record<string, string>,
  schema: Schema,
  timeout: number,
): Promise<z.output<Schema>> {
  const answer = await getJson(new URL(`${url}?${new URLSearchParams(params)}`), timeout);
  const parsed = schema.safeParse(answer);
  if (!parsed.success) throw new Error("Open-Meteo sent an unexpected answer");
  return parsed.data;
}

export function searchCities(search: string): Promise<CityMatch[]> {
  return read(
    "https://geocoding-api.open-meteo.com/v1/search",
    { name: search, count: "6", language: "fr", format: "json" },
    CitySearchResponse,
    SEARCH_TIMEOUT_MS,
  );
}

/**
 * Cache partagé entre toutes les personnes d'une même zone : la clé est la position arrondie,
 * jamais le compte. Une panne est gardée une minute, pour ne pas faire attendre chaque page.
 */
export async function getForecast(latitude: number, longitude: number): Promise<Forecast | null> {
  "use cache: remote";
  try {
    const forecast = await read(
      "https://api.open-meteo.com/v1/forecast",
      {
        latitude: String(latitude),
        longitude: String(longitude),
        current: "temperature_2m,weather_code",
        hourly: "cloud_cover",
        forecast_days: "2",
        timeformat: "unixtime",
      },
      ForecastResponse,
      FORECAST_TIMEOUT_MS,
    );
    cacheLife({ stale: 300, revalidate: 1800, expire: 3600 });
    return forecast;
  } catch (error) {
    logError("Weather unavailable", error);
    cacheLife({ stale: 30, revalidate: 60, expire: 120 });
    return null;
  }
}
