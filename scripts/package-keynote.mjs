import { build, createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, extname, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { score: { type: 'string' }, out: { type: 'string' } },
});
process.env.NODE_ENV = 'production';
const input = resolve(values.score ?? 'src/keynote/resonance.json');
const destination = resolve(values.out ?? 'public/shows/resonance.html');
const data = JSON.parse(await readFile(input, 'utf8'));
const types = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
};
for (const scene of data.scenes ?? []) {
  for (const field of ['image', 'video']) {
    const source = scene[field + 'File'];
    if (!source) continue;
    const kind = types[extname(source).toLowerCase()];
    if (!kind?.startsWith(field + '/'))
      throw Error('Unsupported ' + field + ' file: ' + source);
    const bytes = await readFile(resolve(dirname(input), source));
    scene[field] = 'data:' + kind + ';base64,' + bytes.toString('base64');
    delete scene[field + 'File'];
  }
}
const score = JSON.stringify(data);
const validator = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-keynote',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
});
try {
  (await validator.ssrLoadModule('/src/keynote/score.ts')).readScore(score);
} finally {
  await validator.close();
}

const built = await build({
  configFile: false,
  publicDir: false,
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    write: false,
    cssCodeSplit: false,
    reportCompressedSize: false,
    lib: {
      entry: 'src/keynote/portable.tsx',
      formats: ['iife'],
      name: 'MotionShow',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const output = built[0].output;
const js = output
  .find((o) => o.type === 'chunk')
  .code.replace(/<\/script/gi, '<\\/script');
const css = output.find(
  (o) => o.type === 'asset' && o.fileName.endsWith('.css'),
).source;
const title = data.title
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${css}</style></head><body style="margin:0;background:#000"><div id="root"></div><script type="application/json" id="k-embedded-score">${score.replaceAll('<', '\\u003c')}</script><script>${js}</script></body></html>`;
await mkdir(dirname(destination), { recursive: true });
const temporary = destination + '.' + randomUUID() + '.tmp';
try {
  await writeFile(temporary, html);
  await rename(temporary, destination);
} finally {
  await rm(temporary, { force: true });
}
console.log(
  'Packed ' +
    destination +
    ' (' +
    (Buffer.byteLength(html) / 1048576).toFixed(1) +
    ' MiB)',
);
