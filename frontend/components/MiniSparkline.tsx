"use client";

// Tiny 60x24 SVG sparkline that draws itself on mount.
export default function MiniSparkline({
  data,
  direction,
  width = 60,
  height = 24,
}: {
  data: (number | null)[];
  direction: "up" | "down";
  width?: number;
  height?: number;
}) {
  const pts = data.filter((d): d is number => typeof d === "number");
  if (pts.length < 2) return <div style={{ width, height }} />;

  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = max - min || 1;
  const stepX = width / (pts.length - 1);
  const coords = pts.map((v, i) => [i * stepX, height - ((v - min) / range) * (height - 4) - 2]);
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const color = direction === "up" ? "var(--bull)" : "var(--bear)";
  const id = `spk-${direction}-${Math.round(coords[0][1])}`;
  // approximate path length for the draw animation
  let len = 0;
  for (let i = 1; i < coords.length; i++) len += Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ strokeDasharray: len, ["--spark-len" as string]: String(len), animation: "sparkline-draw 0.8s ease-out forwards" }}
      />
    </svg>
  );
}
