import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

/** Writes a service worker that keeps the whole app on the device, so that it starts without a network. */
function offline(dir: string): Plugin {
  return {
    name: 'offline',
    closeBundle() {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(f => f.isFile() && f.name !== 'sw.js')
        .map(f => `${f.parentPath}/${f.name}`.slice(dir.length + 1)).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(`${dir}/${f}`));
      writeFileSync(`${dir}/sw.js`, `const CACHE = 'chess-drills-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('chess-drills-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const wanted = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(wanted, { ignoreSearch: true })).then(r => r ?? fetch(e.request)));
});
`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const web = mode === 'web';
  const outDir = fileURLToPath(new URL(web ? 'dist-web' : 'dist', import.meta.url));
  return {
    base: './',
    plugins: [svelte(), ...(web ? [offline(outDir)] : [])],
    build: { outDir, license: { fileName: 'licenses.md' } },
    // The web version is public: it must not contain any drills.
    resolve: { alias: web ? [{ find: /^\.\/bundled$/, replacement: fileURLToPath(new URL('src/lib/bundled.web.ts', import.meta.url)) }] : [] },
    // Progress is stored per address, so the port of the real app must never change.
    preview: { port: 4173, strictPort: true },
    server: { port: 5173, strictPort: true },
  };
});
