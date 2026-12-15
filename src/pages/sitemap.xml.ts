import { articles } from '../data/articles';
import { site } from '../data/person';

export function GET() {
  // Editorial dates only. Rebuilding unchanged content shouldn't change lastmod.
  const posts = articles.map(post => ({ path: post.href, modified: post.modified ?? post.date }));
  const paths = [
    { path: '/', modified: '2026-12-16' },
    { path: '/cv/', modified: '2026-12-15' },
    { path: '/engineering/', modified: posts.map(p => p.modified).sort().at(-1) },
    ...posts,
  ];
  const entries = paths.map(({ path, modified }) => {
    const url = new URL(path, site).href.replaceAll('&', '&amp;');
    return `  <url><loc>${url}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ''}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
