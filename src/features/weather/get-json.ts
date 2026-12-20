import "server-only";
import { get } from "node:https";
import { text } from "node:stream/consumers";

/**
 * Lit du JSON sans `fetch` : celui de Node abandonne une adresse après 250 ms, alors que le
 * serveur de recherche d'Open-Meteo met parfois plus de 2 s à accepter la connexion. Ce délai
 * ne se règle que par requête ici, ou pour tout le serveur avec `fetch`.
 * Les redirections ne sont pas suivies, et les erreurs ne citent jamais l'adresse appelée.
 */
export async function getJson(url: URL, timeout: number): Promise<unknown> {
  const { status, body } = await new Promise<{ status?: number; body: string }>(
    (resolve, reject) => {
      const options = {
        signal: AbortSignal.timeout(timeout),
        // La moitié du temps : s'il y a une seconde adresse, elle garde sa chance.
        autoSelectFamilyAttemptTimeout: timeout / 2,
      };
      get(url, options, (response) => {
        text(response).then((body) => resolve({ status: response.statusCode, body }), reject);
      }).on("error", reject);
    },
  );
  if (status !== 200) throw new Error(`Unexpected status ${status}`);
  return JSON.parse(body);
}
