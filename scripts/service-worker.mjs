// Writes dist/sw.js and dist/offline-files.json after each build.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Without this, a phone finds out it needs the big map file only after the small one has arrived.
async function preload(root) {
  const needs = async (file, seen = new Set()) => {
    const js = await readFile(path.join(root, '_astro', file), 'utf8');
    for (const [, next] of js.matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)) if (!seen.has(next)) { seen.add(next); await needs(next, seen); }
    return seen;
  };
  for (const name of await readdir(root, { recursive: true })) {
    if (!name.endsWith('.html')) continue;
    const html = await readFile(path.join(root, name), 'utf8');
    const files = new Set();
    for (const [, src] of html.matchAll(/<script type="module" src="\/_astro\/([^"]+)"/g)) for (const f of await needs(src)) files.add(f);
    if (files.size) await writeFile(path.join(root, name), html.replace('</head>', [...files].map((f) => `<link rel="modulepreload" href="/_astro/${f}">`).join('') + '</head>'));
  }
}

export function serviceWorker() {
  return {
    name: 'pdx-service-worker',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const root = fileURLToPath(dir);
        await preload(root);
        const all = (await readdir(path.join(root, '_astro'))).filter((f) => !f.endsWith('.map'));
        // The font package ships every alphabet. The guide is in English, so Latin is enough.
        const files = all.filter((f) => !/\.woff2$/.test(f) || /overpass-latin-wght-normal/.test(f)).map((f) => `/_astro/${f}`);
        const big = /map|walk|worker/i;
        const shell = ['/', '/offline/', '/saved/', ...files.filter((f) => /\.(css|woff2)$/.test(f) || !big.test(f))];
        const source = await readFile(new URL('./sw.template.js', import.meta.url), 'utf8');
        const hash = createHash('sha256').update(source);
        for (const f of ['index.html', 'offline/index.html', 'saved/index.html']) hash.update(await readFile(path.join(root, f)));
        hash.update(files.join());
        const version = hash.digest('hex').slice(0, 10);
        await writeFile(path.join(root, 'sw.js'), source.replace('__VERSION__', version).replace('["__SHELL__"]', JSON.stringify(shell)));
        await writeFile(path.join(root, 'offline-files.json'), JSON.stringify(files));
      },
    },
  };
}
