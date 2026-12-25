/** Ce que l'appareil propose, d'après ce que dit son navigateur. Sert seulement aux textes. */
export type Device = "iphone" | "android" | "other";

export function deviceOf(userAgent: string): Device {
  if (/iPhone/.test(userAgent)) return "iphone";
  return /Android/.test(userAgent) ? "android" : "other";
}

export const DEVICE_TEXT: Record<Device, { name: string; open: string; add: string }> = {
  iphone: { name: "iPhone", open: "Ouvrir avec Face ID", add: "Ajouter Face ID" },
  android: {
    name: "Téléphone Android",
    open: "Ouvrir avec mon empreinte",
    add: "Ajouter mon empreinte",
  },
  other: {
    name: "Ordinateur ou tablette",
    open: "Ouvrir avec cet appareil",
    add: "Ajouter cet appareil",
  },
};
