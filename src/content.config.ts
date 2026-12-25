import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The build stops if a page has no source or no check date.
const sources = z.array(z.url()).min(1);
const checked = z.iso.date();
const line = z.string().refine((s) => !s.includes('[NEED'), 'has an unfilled gap').optional();
const lines = z.array(z.string()).optional();

const places = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/places' }),
  schema: z.object({
    name: z.string(),
    summary: z.string().max(170),
    order: z.number(),
    at: z.tuple([z.number(), z.number()]).optional(), // longitude, latitude. Left out for things found in many places, which show in lists only.
    area: z.string(),
    region: z.string().optional(), // only for places outside Portland; a slug from src/data/areas.ts
    part: z.string().optional(), // what the copy says. The map goes by coordinates.
    entry: z.enum(['Free', 'Ticket needed', 'Free to browse', 'Varies']),
    setting: z.enum(['Outdoors', 'Indoors', 'Both']),
    tip: line,
    official: z.object({ label: z.string(), url: z.url() }).optional(),
    when: line, // usual time of year, for yearly events
    time_needed: line, best_time: line, getting_there: line, access: line, dogs: line, look_for: line,
    good_for: lines, nearby: lines,
    sources, checked,
  }),
});
export const collections = { places };
