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
