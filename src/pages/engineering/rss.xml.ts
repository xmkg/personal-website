import { articles, feed, description } from '../../data/articles';
import { person, site } from '../../data/person';

function xml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function GET() {
  const items = [...articles].reverse().map(post => {
    const url = xml(new URL(post.href, site).href);
    return `<item>
      <title>${xml(post.title)}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description>${xml(post.description)}</description>
    </item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Engineering · ${xml(person.name)}</title>
    <link>${site}engineering/</link>
    <atom:link href="${new URL(feed, site).href}" rel="self" type="application/rss+xml"/>
    <language>en</language>
    <description>${xml(description)}</description>
    ${items.join('\n')}
  </channel>
</rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
