import { chromium } from 'playwright';
import { join } from 'node:path';

// Render only built files. Use the public origin so PDF links resolve on the deployed site.
export async function generateCV(dir, site) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const failures = [];
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== site.origin) return route.abort();
      try {
        await route.fulfill({ path: join(dir, url.pathname === '/cv/' ? 'cv/index.html' : url.pathname) });
      } catch {
        failures.push(url.pathname);
        await route.abort();
      }
    });
    await page.emulateMedia({ media: 'print' });
    await page.goto(new URL('cv/', site).href);
    await page.evaluate(() => document.fonts.ready);
    if (failures.length) throw new Error('Missing CV assets: ' + failures.join(', '));
    const pdf = await page.pdf({ path: join(dir, 'mustafa_gilor_cv.pdf'), preferCSSPageSize: true, tagged: true });
    // Chromium emits one uncompressed page dictionary per sheet.
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    if (pages !== 2) throw new Error(`Expected a two-page CV, found ${pages}. Check the print layout.`);
  } finally {
    await browser.close();
  }
}
