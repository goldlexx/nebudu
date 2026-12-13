import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { verifyBuild } from './verify-build.mjs';
import { landingPages, languageRoots } from '../src/i18n/paths.ts';

await build();

const prerenderRoutes = [
  ...Object.entries(languageRoots),
  ...Object.entries(landingPages).flatMap(([language, pages]) =>
    Object.entries(pages).map(([page, path]) => [language + '-' + page, path])),
];

const temporaryDirectory = await mkdtemp(resolve('node_modules/.nebudu-prerender-'));
try {
  for (const [routeKey, pathname] of prerenderRoutes) {
    const outDir = resolve(temporaryDirectory, routeKey);
    await build({
      define: { __PRERENDER_PATH__: JSON.stringify(pathname) },
      build: {
        ssr: true,
        ssrEmitAssets: true,
        copyPublicDir: false,
        outDir,
        rollupOptions: { input: 'src/prerender.tsx' },
      },
    });
    const { renderPath } = await import(pathToFileURL(resolve(outDir, 'prerender.js')).href);
    const index = resolve('dist', `.${pathname}index.html`);
    const html = await readFile(index, 'utf8');
    const root = '<div id="root"></div>';
    if (!html.includes(root)) throw new Error(`Missing React root: ${index}`);
    const content = renderPath(pathname);
    for (const [, asset] of content.matchAll(/\b(?:src|srcSet)="\/(assets\/[^"]+)"/g)) {
      await readFile(resolve('dist', asset));
    }
    await writeFile(index, html.replace(root, () => `<div id="root">${content}</div>`));
  }
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true });
}

await verifyBuild();
