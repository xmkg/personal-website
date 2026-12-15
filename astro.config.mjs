// @ts-check
import { defineConfig } from 'astro/config';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generateCV } from './tools/cv.mjs';
import { prepareAssets } from './tools/assets.mjs';

const site = 'https://mustafagilor.com';
const cv = {
  name: 'cv-pdf',
  hooks: {
    'astro:build:done': ({ dir }) => generateCV(fileURLToPath(dir), new URL(site)),
  },
};

/** After the page is rendered, compile the program it is the output of (tools/x86/build.py). */
const x86 = {
  name: 'site-elf',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const python = process.platform === 'win32' ? 'python' : 'python3';
      const r = spawnSync(python, ['tools/x86/build.py', fileURLToPath(dir)], { encoding: 'utf8' });
      if (r.error) throw r.error;
      if (r.status !== 0) throw new Error(`tools/x86/build.py failed\n${r.stdout}${r.stderr}`);
      for (const line of r.stdout.trimEnd().split('\n')) logger.info(line);
      await prepareAssets(fileURLToPath(dir));
    },
  },
};

export default defineConfig({
  site,
  trailingSlash: 'ignore',
  integrations: [cv, x86],
});
