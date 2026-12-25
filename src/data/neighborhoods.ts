// The words come from the copywriter's batches, through scripts/import-copy.py.
import copy from './copy/neighborhoods.json';
import type { LngLat } from '../lib/geo';
export interface Neighborhood {
  name: string; sentence: string; at: LngLat; text: string[]; start?: string | null; look: string[]; goodFor?: string | null;
  places: string[]; walk?: string | null; official?: { label: string; url: string } | null; sources: string[];
}
export const checked = '2026-12-24';
export const neighborhoods = copy as unknown as Neighborhood[];
