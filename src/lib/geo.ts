export type LngLat = [number, number];
/** Distance in metres. Accurate enough at city scale. */
export function metres(a: LngLat, b: LngLat): number {
  const rad = Math.PI / 180;
  const x = (b[0] - a[0]) * rad * Math.cos(((a[1] + b[1]) / 2) * rad);
  return 6371000 * Math.hypot(x, (b[1] - a[1]) * rad);
}
export function friendly(m: number): string {
  const feet = m * 3.28084;
  if (feet < 1000) return `${Math.max(10, Math.round(feet / 10) * 10)} feet`;
  return `${(m / 1609.34).toFixed(1)} miles`;
}

/** How far a point is from the edge of a closed ring, in degrees of latitude. Only good for comparing. */
export function toEdge([x, y]: LngLat, ring: LngLat[]): number {
  const k = Math.cos((y * Math.PI) / 180);
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = [(ring[i - 1][0] - x) * k, ring[i - 1][1] - y], [bx, by] = [(ring[i][0] - x) * k, ring[i][1] - y];
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Is a point inside a closed ring? */
export function inside([x, y]: LngLat, ring: LngLat[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
