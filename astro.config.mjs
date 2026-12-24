import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import { serviceWorker } from './scripts/service-worker.mjs';

export default defineConfig({
  integrations: [svelte(), serviceWorker()],
  build: { inlineStylesheets: 'never' },
  vite: {
    // Keep every script and style in its own file so the security policy can stay strict.
    build: { assetsInlineLimit: 0 },
    worker: { format: 'es' },
  },
});
