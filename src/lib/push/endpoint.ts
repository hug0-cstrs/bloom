const PUSH_HOSTS = ["fcm.googleapis.com"];
const PUSH_HOST_SUFFIXES = [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];

/**
 * Le serveur envoie une requête à cette adresse. Sans liste blanche, une personne
 * connectée pourrait lui faire appeler n'importe quelle machine (SSRF).
 */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  if (endpoint.length > 2048 || !URL.canParse(endpoint)) return false;
  const { protocol, hostname, port, username, password } = new URL(endpoint);
  if (protocol !== "https:" || port || username || password) return false;
  return (
    PUSH_HOSTS.includes(hostname) || PUSH_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  );
}
