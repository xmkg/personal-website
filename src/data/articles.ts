export const description = 'Mustafa Kemal Gılor writes about debugging virtual machines at Canonical and building an MMORPG in Rust.';
export const feed = '/engineering/rss.xml';

interface ArticleModule {
  frontmatter: {
    title: string;
    series?: string;
    accent?: string;
    date: string;
    modified?: string;
    keywords?: string[];
    description: string;
    lead: string;
    cover: string;
    socialTerminal?: string[];
    alt: string;
    caption: string;
    nextNote?: string;
  };
  compiledContent(): string | Promise<string>;
}

// Only published pieces live in articles/. Keep unfinished installments in drafts/.
const files = import.meta.glob<ArticleModule>('../articles/*.md', { eager: true });
export const articles = (await Promise.all(Object.entries(files).map(async ([path, file]) => {
  const slug = path.split('/').pop()!.replace(/\.md$/, '');
  const html = String(await file.compiledContent());
  const meta = file.frontmatter;
  const words = (meta.lead + ' ' + html.replace(/<[^>]*>/g, ' ')).trim().split(/\s+/).length;
  return {
    ...meta, slug, html, href: '/engineering/' + slug + '/',
    minutes: Math.ceil(words / 220),
    published: new Date(meta.date).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    }),
  };
}))).sort((a, b) => a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug));
