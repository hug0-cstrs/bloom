/** « America/Port_of_Spain » → « Port of Spain ». */
export function zoneCity(timeZone: string): string {
  const city = timeZone.split("/").at(-1) ?? timeZone;
  return city.replaceAll("_", " ");
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replaceAll("_", " ");

/** Fuseaux dont le nom contient la recherche, ville d'abord. Rien sous 2 lettres. */
export function searchTimeZones(zones: string[], search: string, limit = 30): string[] {
  const query = fold(search.trim());
  if (query.length < 2) return [];
  const byCity: string[] = [];
  const byName: string[] = [];
  for (const zone of zones) {
    if (fold(zoneCity(zone)).startsWith(query)) byCity.push(zone);
    else if (fold(zone).includes(query)) byName.push(zone);
  }
  return [...byCity, ...byName].slice(0, limit);
}

/** Libellé des trois chiffres de « Mon voyage », accordé au nombre. */
export function statLabel(kind: "activeDays" | "streak" | "flowers", count: number): string {
  const many = count > 1;
  switch (kind) {
    case "activeDays":
      return many ? "jours avec Bloom" : "jour avec Bloom";
    case "streak":
      return many ? "jours de série" : "jour de série";
    case "flowers":
      return many ? "fleurs écloses" : "fleur éclose";
  }
}

export function remindersSummary(active: number): string {
  if (active === 0) return "Aucun";
  return active > 1 ? `${active} actifs` : "1 actif";
}
