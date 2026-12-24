import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// The build stops if a page has no source or no check date.
const sources = z.array(z.url()).min(1);
const checked = z.iso.date();

const places = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/places' }),
  schema: z.object({
    name: z.string(),
    summary: z.string().max(170),
    order: z.number(),
    at: z.tuple([z.number(), z.number()]), // longitude, latitude
    area: z.string(),
    region: z.string().optional(), // only for places outside Portland; a slug from src/data/areas.ts
    entry: z.enum(['Free', 'Ticket needed', 'Free to browse', 'Varies']),
    setting: z.enum(['Outdoors', 'Indoors', 'Both']),
    tip: z.string().optional(),
    official: z.object({ label: z.string(), url: z.url() }),
    sources, checked,
  }),
});
export const collections = { places };
