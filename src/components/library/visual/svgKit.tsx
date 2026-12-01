/* eslint-disable react-refresh/only-export-components -- drawing tables and helpers; Fast Refresh granularity does not matter here. */
/** Small SVG pieces shared by the original diagrams. Colours come from CSS classes, so both themes work. */

export type XY = [number, number];

export const path = (points: XY[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** A filled arrowhead whose tip is at (x, y), pointing along (dx, dy). Drawn as a path, so no marker ids can collide. */
export function Head({ x, y, dx, dy, className = "v-head", size = 7 }: { x: number; y: number; dx: number; dy: number; className?: string; size?: number }) {
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length, uy = dy / length;
  const bx = x - ux * size, by = y - uy * size;
  return <path className={className} d={path([[x, y], [bx - uy * size * 0.5, by + ux * size * 0.5], [bx + uy * size * 0.5, by - ux * size * 0.5]]) + "Z"} />;
}

export function Arrow({ from, to, className = "v-line" }: { from: XY; to: XY; className?: string }) {
  return (
    <>
      <path className={className} d={path([from, to])} />
      <Head className={className.includes("v-accent") ? "v-head is-accent" : className.includes("v-warn") ? "v-head is-warn" : "v-head"} dx={to[0] - from[0]} dy={to[1] - from[1]} x={to[0]} y={to[1]} />
    </>
  );
}

/**
 * Where a leader leaves its label: from the end facing the target, or from above or below the words, so that the line
 * never runs through them. The width is estimated for the 11-unit diagram font.
 */
export function leaderStart(x: number, y: number, to: XY, anchor: "start" | "middle" | "end", text: string): XY {
  const width = text.length * 5.6;
  const left = anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
  const right = left + width;
  if (to[0] < left - 8) return [left - 3, y - 4];
  if (to[0] > right + 8) return [right + 3, y - 4];
  return [Math.min(right - 4, Math.max(left + 4, to[0])), to[1] < y ? y - 12 : y + 5];
}

/** A text label with an optional leader line to the thing it names. */
export function Label({ x, y, to, anchor = "start", children }: { x: number; y: number; to?: XY; anchor?: "start" | "middle" | "end"; children: string }) {
  return (
    <>
      {to ? <path className="v-leader" d={path([leaderStart(x, y, to, anchor, children), to])} /> : null}
      <text textAnchor={anchor} x={x} y={y}>{children}</text>
    </>
  );
}
