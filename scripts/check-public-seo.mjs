import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import imageAliases from '../src/config/public-image-aliases.json' with { type: 'json' };

const state = await mkdtemp(join(tmpdir(), 'imiles-seo-'));
const environment = {
  ...process.env,
  CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false',
  WRANGLER_SEND_METRICS: 'false',
};
const cli = 'node_modules/wrangler/bin/wrangler.js';
const wrangler = (args) =>
  execFileSync(process.execPath, [cli, ...args, '--local', '--persist-to', state], {
    env: environment,
    stdio: 'pipe',
  });

const socket = createServer();
await new Promise((resolve, reject) => {
  socket.once('error', reject);
  socket.listen(0, '127.0.0.1', resolve);
});
const { port } = socket.address();
await new Promise((resolve) => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const request = (path, method = 'GET', headers) =>
  fetch(new URL(path, origin), { method, headers, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
const pathname = (url) => new URL(url).pathname;
const probePath = '/zh/blog/seo-ci-published-post';
let worker;

try {
  wrangler(['d1', 'migrations', 'apply', 'BLOG-DB']);
  worker = spawn(process.execPath, [cli, 'dev', '--ip', '127.0.0.1', '--port', String(port),
    '--local', '--persist-to', state, '--log-level', 'error'], { env: environment, stdio: 'inherit' });
  let ready = false;
  for (let attempt = 0; attempt < 60 && worker.exitCode === null; attempt++) {
    try {
      ready = (await request('/robots.txt')).ok;
      if (ready) break;
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    await setTimeout(500);
  }
  assert(ready, 'Local Worker failed to start');
  const robots = await (await request('/robots.txt')).text();
  assert.match(robots, /^Sitemap:\s*https:\/\/imiles\.me\/sitemap\.xml\s*$/m);
  assert.equal((await request(probePath)).status, 404);
  assert(!(await (await request('/sitemap.xml')).text()).includes(probePath));

  // Insert after the Worker has already served requests to exercise discovery
  // of native D1 content without rebuilding Astro or restarting the Worker.
  wrangler(['d1', 'execute', 'BLOG-DB', '--command', `
    INSERT INTO cms_posts
      (id,collection,format,lang,slug,target_path,public_path,title,description,pub_date,updated_date,tags,
       content_raw,content_html,source,source_hash,source_bytes,created_by,updated_by,created_at,updated_at)
    VALUES ('seo-probe','blog','md','zh','seo-ci-published-post','content/blog/seo-ci-published-post-zh.md',
      '${probePath}','SEO CI Post','Synthetic publication',1790000000000,1789900000000,'[]',
      '# AEO','<h1 id="aeo">AEO</h1><h2 id="conclusion">First</h2><h2 id="conclusion">Second</h2>',
      'source','seo-probe',6,'ci','ci',1790000000000,1790000000000);
    INSERT INTO cms_posts
      (id,collection,format,lang,slug,target_path,public_path,title,description,pub_date,tags,
       content_raw,content_html,source,source_hash,source_bytes,created_by,updated_by,created_at,updated_at)
    VALUES ('seo-legacy-story','stories','md','en','fragment','content/stories/fragment.md',
      '/stories/fragment','Saved story revision','Previously published revision',1790000000000,'[]',
      'Persisted story body','<p>Persisted story body</p>','story','seo-legacy-story',5,'ci','ci',1790000000000,1790000000000);
    INSERT INTO friend_links
      (id,name,submitted_url,canonical_url,description,status,submission_key_hash,
       submission_payload_hash,reviewed_by,reviewed_at,published_at,updated_by,created_at,updated_at)
    VALUES ('seo-friend','SEO test friend','https://example.org','https://example.org','Friend SSR sample',
      'active','seo-friend','seo-friend','ci',1,1,'ci',1,1);
  `]);
  const fragments = await request('/stories/fragments');
  assert.equal(fragments.status, 200);
  assert.match(await fragments.text(), /Persisted story body/);
  assert.equal((await request('/stories/fragment')).status, 404);
  const wrongLocale = await request('/blog/ai-draft-generation-queue-sse-guide?source=test');
  assert.equal(wrongLocale.status, 308);
  assert.equal(wrongLocale.headers.get('location'), '/zh/blog/ai-draft-generation-queue-sse-guide?source=test');
  const sitemapResponse = await request('/sitemap.xml');
  assert.equal(sitemapResponse.status, 200);
  assert.match(sitemapResponse.headers.get('cache-control'), /no-cache/);
  const sitemap = await sitemapResponse.text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap loc');
  const paths = urls.map(pathname);
  for (const path of ['/playground', probePath, '/stories/fragments', '/zh/stories/fragments']) {
    assert(paths.includes(path), `Missing sitemap URL ${path}`);
  }
  assert(!paths.some((path) => /^\/(?:admin|api|notes|zh\/notes|stories\/fragment$)/.test(path)));
  const rssResponse = await request('/rss.xml');
  assert.equal(rssResponse.status, 200);
  assert.match(rssResponse.headers.get('content-type'), /^application\/rss\+xml/);
  const rss = await rssResponse.text();
  assert.match(rss, /<atom:link [^>]*href="https:\/\/imiles\.me\/rss\.xml"[^>]*rel="self"/);
  assert.match(rss, /<dcterms:language>zh-CN<\/dcterms:language>/);
  const rssLinks = [...rss.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map((match) => match[1]);
  const sitemapUrls = new Set(urls);
  assert(rssLinks.length > 0, 'RSS has no entries');
  assert.equal(new Set(rssLinks).size, rssLinks.length, 'Duplicate RSS URL');
  for (const link of rssLinks) assert(sitemapUrls.has(link), `RSS URL missing from sitemap: ${link}`);
  const discoveryEtags = new Map([
    ['/sitemap.xml', sitemapResponse.headers.get('etag')],
    ['/rss.xml', rssResponse.headers.get('etag')],
  ]);
  for (const [path, etag] of discoveryEtags) {
    assert.match(etag, /^(?:W\/)?"[^"]+"$/, path);
    const head = await request(path, 'HEAD');
    assert.equal(head.status, 200, path);
    assert.equal(head.headers.get('etag'), etag, path);
    assert.equal(await head.text(), '', path);
    const unchanged = await request(path, 'GET', {
      'If-None-Match': `"unrelated", ${etag.replace(/^W\//, '')}`,
    });
    assert.equal(unchanged.status, 304, path);
    assert.equal(unchanged.headers.get('etag'), etag, path);
    assert.match(unchanged.headers.get('cache-control'), /no-cache/);
    assert.equal(await unchanged.text(), '', path);
  }
  assert(rss.includes(probePath));
  assert((await (await request('/zh/blog')).text()).includes(probePath));
  assert((await (await request('/zh/friends')).text()).includes('SEO test friend'));

  const llms = await (await request('/llms.txt')).text();
  assert.equal([...llms.matchAll(/^## English Projects$/gm)].length, 1);
  assert.match(llms, /^## Chinese Projects$/m);
  assert.doesNotMatch(llms, /^## (?:English|Chinese) Notes$|https:\/\/imiles\.me\/(?:zh\/)?notes(?:\/|$)/m);
  assert.match(llms, /https:\/\/imiles\.me\/zh\/projects\//);
  const mediaAssets = new Set();
  const ogImages = new Set();
  const resumeFiles = new Set();
  const sectionImages = new Set();
  const sectionTitles = new Set();
  const alternates = new Map();
  for (const url of urls) {
    const path = pathname(url);
    const response = await request(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    assert.equal(canonical, url, `Canonical mismatch for ${path}`);
    assert(!/<meta name="robots" content="noindex/.test(html), path);
    assert.equal([...html.matchAll(/<main\b/g)].length, 1, `Main landmark on ${path}`);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, `Primary heading on ${path}`);
    const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    assert(image, `Missing share image on ${path}`);
    if (new URL(image).origin === new URL(canonical).origin) ogImages.add(pathname(image));
    alternates.set(path, [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)]
      .map((match) => [match[1], pathname(match[2])]));
    const profilePath = /^\/(?:zh\/)?about$/.test(path);
    const isSection = /^(?:\/|\/zh|\/(?:zh\/)?(?:about|blog|friends|projects|stories))$/.test(path);
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
      .map((match) => JSON.parse(match[1]));
    if (isSection) {
      assert(!sectionImages.has(pathname(image)), `Duplicate section image on ${path}`);
      sectionImages.add(pathname(image));
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
      assert(title && !sectionTitles.has(title), `Missing or duplicate section title on ${path}`);
      sectionTitles.add(title);
    }
    if (profilePath) {
      const person = schemas.find((schema) => schema['@type'] === 'Person');
      const profile = schemas.find((schema) => schema['@type'] === 'ProfilePage');
      assert(person?.['@id'] && profile?.mainEntity?.['@id'] === person['@id'], path);
      const resume = html.match(/<a\b[^>]*\bhref="(\/[^"]+\.pdf)"/i)?.[1];
      assert(resume, `Missing resume link on ${path}`);
      resumeFiles.add(resume);
    }
    if (/^\/(?:zh\/)?(?:blog|stories|projects)$/.test(path)) {
      assert(schemas.some((schema) => schema['@type'] === 'CollectionPage' && schema.mainEntity?.['@type'] === 'ItemList'), path);
    }
    if (path === '/' || path === '/zh') {
      const timeline = html.match(/<section\b[^>]*\bid="experience-section"[^>]*>([\s\S]*?)<\/section>/)?.[1];
      assert(timeline, `Missing experience timeline on ${path}`);
      const entries = [...timeline.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)];
      assert(entries.length > 0, `Empty experience timeline on ${path}`);
      assert(entries.some(([, entry]) => /<p\b[^>]*>\s*[^<\s]/.test(entry)),
        `Missing experience descriptions on ${path}`);
      const projectLinks = [...timeline.matchAll(/\bhref="((?:\/zh)?\/projects\/[^"]+)"/g)]
        .map(([, href]) => href);
      assert(projectLinks.length > 0, `Missing experience project links on ${path}`);
      for (const href of projectLinks) {
        assert.equal(href.startsWith('/zh/'), path === '/zh', `Wrong language for ${href} on ${path}`);
        assert(paths.includes(href), `Missing project ${href} on ${path}`);
      }
      const sectionNav = [...html.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/g)]
        .find(([, , body]) => body.includes('href="#experience-section"'));
      assert(sectionNav, `Missing section navigation on ${path}`);
      const [, attributes, body] = sectionNav;
      assert.match(attributes, /\baria-label="[^"]+"/, path);
      for (const [, id] of body.matchAll(/\bhref="#([^"]+)"/g)) {
        assert(html.includes(`id="${id}"`), `Missing anchor #${id} on ${path}`);
      }
    }
    if (/^\/zh\/blog\/(?:ai-draft-generation-queue-sse-guide|astro-to-nuxt-ecosystem-fullstack)$/.test(path)) {
      const images = [...html.matchAll(/<img\b[^>]*src="(\/images\/blog\/zh\/[^"]+\.webp)"[^>]*>/g)];
      assert(images.length > 0, `Missing WebP images on ${path}`);
      for (const [, src] of images) mediaAssets.add(src);
    }
    if (path === probePath) {
      assert.match(html, /<h2\b[^>]*>AEO<\/h2>/, path);
      const headingIds = [...html.matchAll(/<h[2-6]\b[^>]*\bid="([^"]+)"/g)]
        .map(([, id]) => id);
      assert.equal(new Set(headingIds).size, headingIds.length, `Duplicate heading ID on ${path}`);
      const article = schemas.find((schema) => schema['@type'] === 'BlogPosting');
      assert(article && Date.parse(article.dateModified) >= Date.parse(article.datePublished),
        `Invalid article dates on ${path}`);
    }
    if (path.endsWith('/stories/fragments')) {
      assert.match(html, /hreflang="en" href="[^"]+\/stories\/fragments"/);
      assert.match(html, /hreflang="zh-CN" href="[^"]+\/zh\/stories\/fragments"/);
    }
  }
  for (const [path, links] of alternates) {
    assert(links.some(([language, alternate]) => language !== 'x-default' && alternate === path), `Missing self hreflang on ${path}`);
    for (const [, alternate] of links) {
      assert(alternates.get(alternate)?.some(([, back]) => back === path), `Broken hreflang ${path} -> ${alternate}`);
    }
  }
  for (const resume of resumeFiles) {
    const response = await request(resume, 'HEAD');
    assert.equal(response.status, 200, resume);
    assert.match(response.headers.get('content-type'), /^application\/pdf\b/, resume);
  }
  for (const src of mediaAssets) {
    const response = await request(src, 'HEAD');
    assert.equal(response.status, 200, src);
    assert.match(response.headers.get('content-type'), /^image\/webp/, src);
  }
  for (const [legacy, target] of Object.entries(imageAliases)) {
    const [redirect, image] = await Promise.all([
      request(`${legacy}?source=archive`, 'HEAD'),
      request(target, 'HEAD'),
    ]);
    assert.equal(redirect.status, 308, legacy);
    assert.equal(redirect.headers.get('location'), `${target}?source=archive`, legacy);
    assert.equal(image.status, 200, target);
    assert.match(image.headers.get('content-type'), /^image\/webp/, target);
  }
  for (const image of ogImages) {
    for (const method of ['GET', 'HEAD']) {
      const response = await request(image, method);
      assert.equal(response.status, 200, `${method} ${image}`);
      assert.match(response.headers.get('content-type'), /^image\//);
      await response.body?.cancel();
    }
  }

  for (const path of ['/zh/blog', '/zh/projects/mtimer']) {
    const response = await request(`${path}/?source=test`);
    assert.equal(response.status, 308, path);
    assert.equal(response.headers.get('location'), `${path}?source=test`);
  }
  const updatedDate = 1790003600000;
  const updatedIso = new Date(updatedDate).toISOString();
  wrangler(['d1', 'execute', 'BLOG-DB', '--command',
    `UPDATE cms_posts SET updated_date = ${updatedDate}, title = 'SEO CI Updated' WHERE id = 'seo-probe'`,
  ]);
  for (const [path, etag] of discoveryEtags) {
    const changed = await request(path, 'GET', { 'If-None-Match': etag });
    assert.equal(changed.status, 200, path);
    assert.notEqual(changed.headers.get('etag'), etag, path);
    const dateElement = path === '/sitemap.xml' ? 'lastmod' : 'dcterms:modified';
    assert((await changed.text()).includes(`<${dateElement}>${updatedIso}</${dateElement}>`), path);
  }
  assert((await (await request(probePath)).text()).includes('SEO CI Updated'));
  assert((await (await request('/zh/blog')).text()).includes('SEO CI Updated'));

  wrangler(['d1', 'execute', 'BLOG-DB', '--command',
    "UPDATE cms_posts SET status = 'archived' WHERE id = 'seo-probe'",
  ]);
  assert.equal((await request(probePath)).status, 404);
  for (const path of discoveryEtags.keys()) {
    assert(!(await (await request(path)).text()).includes(probePath), path);
  }

  // If both records exist, the canonical D1 record takes priority in pages, lists and feeds.
  wrangler(['d1', 'execute', 'BLOG-DB', '--command', `
    INSERT INTO cms_posts
      (id,collection,format,lang,slug,target_path,public_path,title,description,pub_date,tags,
       content_raw,content_html,source,source_hash,source_bytes,created_by,updated_by,created_at,updated_at)
    VALUES ('seo-canonical-story','stories','md','en','fragments','content/stories/fragments-en.md',
      '/stories/fragments','Canonical story revision','Canonical revision',1789900000000,'[]',
      'Canonical story body','<p>Canonical story body</p>','story','seo-canonical-story',5,'ci','ci',1789900000000,1789900000000)
  `]);
  for (const path of ['/stories/fragments', '/stories', '/rss.xml']) {
    const html = await (await request(path)).text();
    assert.match(html, /Canonical story revision/, path);
    assert.doesNotMatch(html, /Saved story revision/, path);
  }

  assert.equal((await request('/stories/fragment/')).status, 404);
  assert.equal((await request('/stories/fragment')).status, 404);
  assert.equal((await request('/zh/stories/fragment')).status, 404);
  assert.equal((await request('/notes')).status, 404);
  assert.equal((await request('/zh/notes')).status, 404);
  assert.equal((await request('/zh/notes/javascript-package-managers-comparison')).status, 404);
  console.log(`SEO checks passed for ${paths.length} public URLs and ${ogImages.size} share images`);
} finally {
  if (worker && worker.exitCode === null && worker.signalCode === null) {
    const exited = new Promise((resolve) => worker.once('exit', resolve));
    worker.kill();
    await exited;
  }
  await rm(state, { recursive: true, force: true });
}
