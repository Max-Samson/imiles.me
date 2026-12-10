import { mkdir, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import imageAliases from "../src/config/public-image-aliases.json" with { type: "json" };

const distDir = resolve("dist");
const assetsIgnorePath = resolve(distDir, ".assetsignore");

await mkdir(distDir, { recursive: true });
await writeFile(assetsIgnorePath, "_worker.js\n", "utf8");

const htmlPaths = (await readdir(distDir, { recursive: true }))
  .filter((file) => file.endsWith('/index.html') && !file.startsWith('admin/'))
  .map((file) => `/${file.slice(0, -'/index.html'.length)}`)
  .sort();
const redirects = [
  ...htmlPaths.map((path) => `${path}/ ${path} 308`),
  ...Object.entries(imageAliases).map(([source, target]) => `${source} ${target} 308`),
];
await writeFile(resolve(distDir, '_redirects'), redirects.join('\n') + '\n');

// Static Assets serves prerendered HTML before Astro can set response headers.
const cache = 'public, max-age=60, s-maxage=300, stale-while-revalidate=1800';
await writeFile(resolve(distDir, '_headers'), [
  '/projects/*',
  '/zh/projects/*',
  '/zh/notes/*',
].map((path) => `${path}\n  ! Cache-Control\n  Cache-Control: ${cache}`).join('\n') + '\n');
