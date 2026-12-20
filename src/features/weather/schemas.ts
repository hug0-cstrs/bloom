import { z } from "zod";

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

/** Une décimale, soit environ 11 km, comme dans la base. */
const round = (value: number) => Math.round(value * 10) / 10;

export const CitySearchSchema = z.object({ search: z.string().trim().min(2).max(80) });

/** Ville choisie, ou `null` pour l'effacer et couper la météo. */
export const UpdateCitySchema = z.object({
  city: z
    .object({
      name: z.string().trim().min(1).max(80),
      latitude: latitude.transform(round),
      longitude: longitude.transform(round),
    })
    .nullable(),
});

export type City = NonNullable<z.output<typeof UpdateCitySchema>["city"]>;
export type CityMatch = City & { id: number; region: string };

/** Réponse du service de recherche. Sans résultat, `results` est absent. */
export const CitySearchResponse = z
  .object({
    results: z
      .array(
        z.object({
          id: z.number(),
          name: z.string().min(1).max(80),
          latitude,
          longitude,
          admin1: z.string().optional(),
          country: z.string().optional(),
        }),
      )
      .default([]),
  })
  .transform(({ results }): CityMatch[] =>
    results.map(({ id, name, admin1, country, ...position }) => ({
      id,
      name,
      region: [admin1, country].filter(Boolean).join(", "),
      latitude: round(position.latitude),
      longitude: round(position.longitude),
    })),
  );

export const ForecastResponse = z
  .object({
    current: z.object({ temperature_2m: z.number(), weather_code: z.number() }),
    hourly: z.object({
      time: z.array(z.number()),
      cloud_cover: z.array(z.number().nullable()),
    }),
  })
  .transform(({ current, hourly }) => ({
    temperature: current.temperature_2m,
    code: current.weather_code,
    /** Couverture nuageuse en %, par instant Unix en secondes. */
    clouds: hourly.time.map((time, index) => ({ time, cover: hourly.cloud_cover[index] ?? null })),
  }));

export type Forecast = z.output<typeof ForecastResponse>;
