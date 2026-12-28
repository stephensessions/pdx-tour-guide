// Remembers, on this phone only, that someone found the 100th restaurant. After that it shows on the map.
import type { Pin } from './pins';
const KEY = 'pdx-number-100';
export function found(): Pin | undefined { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined; } catch { return undefined; } }
export function remember(pin: string) { try { localStorage.setItem(KEY, pin); } catch { /* private window: it stays a surprise */ } }
