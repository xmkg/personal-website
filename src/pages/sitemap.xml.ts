import { articles } from '../data/articles';
import { site } from '../data/person';

export function GET() {
  const paths = ['/', '/cv/', '/engineering/', ...articles.map(article => article.href)];
  const entries = paths.map(path => {
    const url = new URL(path, site).href.replaceAll('&', '&amp;');
    const priority = path === '/' ? '1.00' : path === '/cv/' ? '0.80' : null;
    return `  <url><loc>${url}</loc>${priority ? `<priority>${priority}</priority>` : ''}</url>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
