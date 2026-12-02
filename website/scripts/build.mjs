import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

await build();

const temporaryDirectory = await mkdtemp(resolve('node_modules/.nebudu-prerender-'));
try {
  await build({
    build: {
      ssr: true,
      ssrEmitAssets: true,
      copyPublicDir: false,
      outDir: temporaryDirectory,
      rollupOptions: { input: 'src/prerender.tsx' },
    },
  });
  const { renderHome } = await import(pathToFileURL(resolve(temporaryDirectory, 'prerender.js')).href);
  const index = 'dist/index.html';
  const html = await readFile(index, 'utf8');
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error('В HTML главной отсутствует контейнер React.');
  const content = renderHome();
  for (const [, asset] of content.matchAll(/\b(?:src|srcSet)="\/(assets\/[^"]+)"/g)) {
    await readFile(resolve('dist', asset));
  }
  await writeFile(index, html.replace(root, () => `<div id="root">${content}</div>`));
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}
