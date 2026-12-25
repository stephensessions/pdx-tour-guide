import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Sources are welcome but not required (Stephen, 2026-12-24). A page that lists them needs the date they were looked at.
const sources = z.array(z.url()).min(1).optional();
const checked = z.iso.date().optional();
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
  }).refine((p) => !p.sources === !p.checked, 'sources and checked go together'),
});
export const collections = { places };
