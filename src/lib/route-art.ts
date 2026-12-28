// The real shape of a walk or drive, as a small drawing.
const W = 100, H = 60;
export function draw(route: number[][], stops: number[][], flat: (p: number[]) => number[], h = H) {
  const pts = route.map(flat), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), k = Math.min((W - 8) / (Math.max(...xs) - x0), (h - 8) / (Math.max(...ys) - y0));
  const at = (p: number[]) => [4 + (p[0] - x0) * k, 4 + (p[1] - y0) * k];
  return { box: `0 0 ${Math.ceil((Math.max(...xs) - x0) * k + 8)} ${Math.ceil((Math.max(...ys) - y0) * k + 8)}`, line: pts.map((p) => at(p).map((n) => n.toFixed(1)).join(',')).join(' '), dots: stops.map((s) => at(flat(s))) };
}
/** North up, the way a map shows it. */
export const northUp = ([lon, lat]: number[]) => [lon, -lat * 1.43];
export type Art = ReturnType<typeof draw>;
