import type { PartKey } from "@/modules/theme/registry";

/** Small wireframe showing which part of the page a template is. */
export function PartSketch({ part }: { part: PartKey }) {
  const line = (x: number, y: number, w: number, h = 5, fill = "#D5DCE8") => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={2} fill={fill} />;
  const on = "#0D2354";
  return (
    <svg viewBox="0 0 220 130" aria-hidden="true">
      <rect x={10} y={8} width={200} height={114} rx={6} fill="#fff" stroke="#D5DCE8" />
      <rect x={10} y={8} width={200} height={20} rx={6} fill={part === "header" ? on : "#EEF2F8"} />
      {line(18, 15, 26, 6, part === "header" ? "#F3C913" : "#C6CFDF")}
      {[90, 112, 134].map((x) => line(x, 16, 16, 4, part === "header" ? "#fff" : "#C6CFDF"))}
      {line(172, 14, 30, 8, part === "header" ? "#F3C913" : "#C6CFDF")}
      {part === "post" ? (
        <>
          {line(60, 38, 100, 8, on)}
          {line(60, 50, 70)}
          <rect x={52} y={60} width={116} height={18} rx={3} fill="#F3C913" />
          {[83, 91].map((y) => line(60, y, 100, 4, on))}
        </>
      ) : (
        [40, 52, 64, 76].map((y, i) => line(28, y, [120, 164, 150, 90][i]))
      )}
      <rect x={10} y={100} width={200} height={22} rx={6} fill={part === "footer" ? on : "#EEF2F8"} />
      {[20, 70, 120, 168].map((x) => line(x, 108, 32, 5, part === "footer" ? "#F3C913" : "#C6CFDF"))}
    </svg>
  );
}
