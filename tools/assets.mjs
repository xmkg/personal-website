import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, parse } from 'node:path';
import sharp from 'sharp';

// Keep stable download URLs, but pin each page to the assets built alongside it.
export async function prepareAssets(dist) {
  async function emit(name, ext, bytes) {
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
    const url = `/_astro/${name}.${hash}.${ext}`;
    await writeFile(join(dist, url), bytes);
    return url;
  }
  const home = join(dist, 'index.html');
  let html = await readFile(home, 'utf8');
  for (const file of ['program.json', 'site.elf']) {
    const { name, ext } = parse(file);
    const url = await emit(name, ext.slice(1), await readFile(join(dist, file)));
    html = html.replaceAll(`"/${file}"`, `"${url}"`);
  }
  await writeFile(home, html);

  const variants = new Map();
  async function sources(src, limit, sizes) {
    const file = join(dist, src);
    const { width } = await sharp(file).metadata();
    const widths = [480, 800, 1200, 1600].filter(w => w < Math.min(limit, width));
    widths.push(Math.min(limit, width));
    const tags = [];
    for (const format of ['avif', 'webp']) {
      const candidates = [];
      for (const w of widths) {
        const key = `${src}:${w}:${format}`;
        if (!variants.has(key)) {
          const bytes = await sharp(file).resize(w).toFormat(format, {
            quality: format === 'avif' ? 60 : 84, effort: 4,
          }).toBuffer();
          variants.set(key, await emit(`${parse(src).name}-${w}`, format, bytes));
        }
        candidates.push(`${variants.get(key)} ${w}w`);
      }
      tags.push(`<source type="image/${format}" sizes="${sizes}" srcset="${candidates.join(', ')}">`);
    }
    return tags.join('');
  }

  // Covers and inline Markdown screenshots share the same derivatives. Leave
  // full-size links, SVGs, social images and manually supplied srcsets intact.
  const base = join(dist, 'engineering');
  for (const page of await readdir(base, { recursive: true })) {
    if (!page.endsWith('.html')) continue;
    const path = join(base, page);
    const input = await readFile(path, 'utf8');
    const index = page === 'index.html';
    let result = '', cursor = 0;
    for (const match of input.matchAll(/<img\b[^>]*>/g)) {
      const [tag] = match;
      const src = tag.match(/\ssrc="(\/assets\/engineering\/[\w/-]+\.(?:png|jpe?g))"/i)?.[1];
      if (!src || tag.includes('srcset=')) continue;
      const start = match.index;
      const sizes = index ? 'min(89vw, 720px)' : 'min(94vw, 1040px)';
      const sourcesHtml = await sources(src, index ? 1200 : 1920, sizes);
      result += input.slice(cursor, start) + `<picture>${sourcesHtml}${tag}</picture>`;
      cursor = start + tag.length;
    }
    await writeFile(path, result + input.slice(cursor));
  }
}
