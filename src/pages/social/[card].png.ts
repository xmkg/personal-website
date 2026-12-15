import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { articles } from '../../data/articles';
import { person, site } from '../../data/person';
import css from '../../styles/social.css?raw';

interface Card {
  label: string;
  title: string;
  accent?: string;
  subtitle?: string;
  terminal?: string[];
  photo?: string;
  portrait?: boolean;
}

export function getStaticPaths() {
  const cards: Record<string, Card> = {
    home: {
      label: 'Portfolio',
      title: person.name,
      accent: person.familyName,
      terminal: ['> ./site.elf', 'C++ systems engineer · Indie game developer'],
    },
    cv: {
      label: 'Curriculum vitae',
      title: person.name,
      accent: person.familyName,
      subtitle: 'Senior C++ Systems Engineer',
      portrait: true,
    },
    engineering: {
      label: 'Articles',
      title: 'Engineering.',
      accent: 'Engineering.',
      subtitle: 'Systems programming, virtualization and game development',
    },
  };
  for (const post of articles) {
    cards['article-' + post.slug] = {
      label: 'Engineering', title: post.title, accent: post.accent,
      terminal: post.socialTerminal,
      photo: post.socialTerminal ? undefined : post.cover,
    };
  }
  return Object.entries(cards).map(([card, props]) => ({ params: { card }, props }));
}

// Render only local assets. The build needs no font service or running dev server.
export const GET: APIRoute<Card> = async ({ props, params }) => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const fonts = await Promise.all([
      ['mono', 'jetbrains-mono', '500-normal'],
      ['serif', 'instrument-serif', '400-italic'],
    ].map(async ([family, name, style]) => {
      const file = join('node_modules', '@fontsource', name, 'files', name + '-latin-' + style + '.woff2');
      const font = await readFile(file, 'base64');
      return `@font-face{font-family:card-${family};src:url(data:font/woff2;base64,${font})}`;
    }));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(site).origin || !url.pathname.startsWith('/assets/')) return route.abort();
      return route.fulfill({ path: join('public', decodeURIComponent(url.pathname)) });
    });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${fonts.join('')}${css}</style>
      <header><b>mkg<i>.</i></b><span></span></header>
      <main><section><h1></h1></section></main>
      <footer aria-hidden="true"><span></span></footer>`);
    await page.evaluate(async ({ card, site }) => {
      const content = document.querySelector('section')!;
      const title = document.querySelector('h1')!;
      document.querySelector('header span')!.textContent = card.label;
      const accent = card.accent && card.title.endsWith(card.accent) ? card.accent : '';
      title.textContent = card.title.substring(0, card.title.length - accent.length);
      if (accent) {
        const emphasis = document.createElement('em');
        emphasis.textContent = accent;
        title.append(emphasis);
      }
      if (card.photo || card.portrait) {
        const img = new Image();
        img.src = new URL(card.portrait ? '/assets/images/pp.jpg' : card.photo!, site).href;
        if (card.portrait) content.after(img);
        else document.body.prepend(img);
        await img.decode();
      }
      if (card.subtitle) {
        const subtitle = document.createElement('p');
        subtitle.textContent = card.subtitle;
        content.append(subtitle);
      }
      for (const line of card.terminal ?? []) {
        const code = document.createElement('code');
        code.textContent = line;
        content.append(code);
      }
      await document.fonts.ready;
      const fits = () => content.offsetHeight <= content.parentElement!.clientHeight &&
        content.scrollWidth <= content.clientWidth;
      const initial = parseFloat(getComputedStyle(title).fontSize);
      for (let size = initial - 2; !fits() && size >= 32; size -= 2) title.style.fontSize = size + 'px';
      if (!fits()) throw new Error('Social card overflow for ' + card.title);
    }, { card: props, site });
    const png = await page.screenshot({ type: 'png' });
    if (png.length >= 5_000_000) throw new Error('Social card exceeds 5 MB: ' + params.card);
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
  } finally {
    await browser.close();
  }
};
