/** Icône provisoire : croissant de lune doré sur ciel de nuit. */
export function MoonMark({ size }: { size: number }) {
  const moon = size * 0.5;
  const star = Math.max(2, Math.round(size * 0.022));
  const stars = [
    { x: 0.24, y: 0.26 },
    { x: 0.74, y: 0.2 },
    { x: 0.8, y: 0.68 },
    { x: 0.3, y: 0.78 },
  ];
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#1f2a44",
        position: "relative",
      }}
    >
      {stars.map((s, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: size * s.x,
            top: size * s.y,
            width: star,
            height: star,
            borderRadius: "50%",
            background: "#f3eee4",
            opacity: 0.85,
          }}
        />
      ))}
      <div
        style={{
          width: moon,
          height: moon,
          borderRadius: "50%",
          background: "#e9b88a",
          display: "flex",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: moon,
            height: moon,
            borderRadius: "50%",
            background: "#1f2a44",
            left: moon * 0.32,
            top: -moon * 0.14,
          }}
        />
      </div>
    </div>
  );
}
