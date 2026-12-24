/** Branche fleurie au coin de la page, sous les lignes : elle ne passe jamais derrière le texte. */
export function Sprig() {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute right-0 bottom-0 size-24 -scale-y-100 stroke-foreground/50 opacity-70"
    >
      <path d="M120 10C98 22 82 44 74 78M108 0c-4 8-8 14-13 20" />
      <path d="M90 41c10-7 20-5 25 3-9 6-19 5-25-3Z" className="fill-sky" />
      <path d="M81 57c-9-6-18-5-23 2 7 6 17 6 23-2Z" className="fill-mist/50" />
      <g className="fill-orchid/60">
        <circle cx="74" cy="72" r="5.5" />
        <circle cx="82.6" cy="78.2" r="5.5" />
        <circle cx="79.3" cy="88.3" r="5.5" />
        <circle cx="68.7" cy="88.3" r="5.5" />
        <circle cx="65.4" cy="78.2" r="5.5" />
      </g>
      <circle cx="74" cy="81" r="3.4" className="fill-gold" />
    </svg>
  );
}
