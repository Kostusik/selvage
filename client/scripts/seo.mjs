// Runs after the build: robots.txt, sitemap.xml and full addresses for link previews.
// The address comes from SITE_URL, or from Vercel, which knows its own.
import { readFileSync, writeFileSync } from 'node:fs';

const { seo } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const out = new URL(`../${seo.out}/`, import.meta.url);
const host = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
const site = host?.replace(/\/+$/, '');

const rules = ['User-agent: *', ...seo.closed.map((path) => `Disallow: ${path}`)];
if (site) {
  rules.push('', `Sitemap: ${site}/sitemap.xml`);
  const urls = seo.pages.map((path) => `  <url><loc>${site}${path}</loc></url>`).join('\n');
  writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  const index = new URL('index.html', out);
  writeFileSync(index, readFileSync(index, 'utf8').replace(/(property="og:image" content=")\//, `$1${site}/`));
}
writeFileSync(new URL('robots.txt', out), `${rules.join('\n')}\n`);
console.log(site ? `Search files written for ${site}` : 'robots.txt written. Set SITE_URL to get a sitemap and full preview addresses.');
