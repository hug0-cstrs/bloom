import type { ReactNode } from "react";

/** Arrivée sur un écran : rejouée à chaque navigation, en CSS pour ne pas attendre le JavaScript. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="animate-in duration-300 ease-soft fade-in slide-in-from-bottom-2">
      {children}
    </div>
  );
}
