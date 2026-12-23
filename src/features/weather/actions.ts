"use server";

import { refresh } from "next/cache";
import { ActionError, authedAction } from "@/lib/actions";
import { logError } from "@/lib/log";
import { allowAttempt } from "@/lib/rate-limit";
import { searchCities } from "./open-meteo";
import { CitySearchSchema, UpdateCitySchema } from "./schemas";

const MAX_SEARCHES = 30;

export const findCities = authedAction(CitySearchSchema, async ({ search }, { userId }) => {
  if (!(await allowAttempt(`city:${userId}`, MAX_SEARCHES))) {
    throw new ActionError("Beaucoup de recherches d'un coup. Réessaie dans quelques minutes.");
  }
  try {
    return await searchCities(search);
  } catch (error) {
    logError("City search failed", error);
    throw new ActionError("La recherche ne répond pas. Réessaie dans un instant.");
  }
});

export const updateCity = authedAction(UpdateCitySchema, async ({ city }, { supabase, userId }) => {
  const { error } = await supabase
    .from("profiles")
    .update({
      city: city?.name ?? null,
      city_lat: city?.latitude ?? null,
      city_lon: city?.longitude ?? null,
    })
    .eq("id", userId);
  if (error) throw error;
  refresh();
});
