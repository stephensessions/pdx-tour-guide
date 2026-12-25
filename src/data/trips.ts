// Trip Type. The words come from the copywriter's batches, through scripts/import-copy.py.
import copy from './copy/trips.json';
export interface Trip {
  slug: string; name: string; summary: string; length: string; pace: string; car: string; best_time: string; day_notes: string;
  days: { title: string; stops: string[] }[]; text: string[]; checked: string;
}
export const trips: Trip[] = copy;
