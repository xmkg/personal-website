# personal-website

Source code of my personal website: https://mustafagilor.com

The page is the output of a small x86-64 Linux program. Each section of the page is a function in
`site.elf` that `write()`s its text, and the page runs that binary in a debugger view in the browser.

## Editing

The text lives in `src/content/*.md`, one file per section. The front matter sets the function name
(`fn`), the address its text is loaded at (`at`) and how many bytes are reserved for it (`size`).

```sh
npm install
npx playwright install chromium --only-shell  # once per Playwright version
npm run dev       # edit text and layout (the debugger panels stay empty)
npm run build     # render the page, compile site.elf, check the interpreter against gdb
npm run preview   # serve dist/ with the program running
```

`npm run build` needs `clang++`, `ld.lld`, `llvm-objdump` and `gdb` (on Windows: LLVM on `PATH`,
and gdb inside WSL). CI installs them and deploys `master` to GitHub Pages.

## How it fits together

- `src/pages/index.astro` renders the sections into `dist/index.html`.
- Each Markdown file in `src/articles/` generates an article and entries on `/engineering/`,
  in `/engineering/rss.xml` and in `/sitemap.xml`. Set `series` to group related posts.
  Keep unpublished work in `src/drafts/`. The original case study there uses the curated
  board excerpts and measurements in `src/data/engineering.ts`. Keep private board exports
  out of the build.
- `src/pages/social/[card].png.ts` renders 1200 × 630 PNG previews with Chromium.
  Articles use the title and a local cover under `public/assets/`. Set `socialTerminal`
  to a list of short terminal lines for a text-only card. Preview the results in `dist/social/`.
- Edit `src/data/cv.ts` for the CV and `src/data/person.ts` for shared identity details.
  Astro renders `/cv/` as static HTML. During production builds `tools/cv.mjs` prints that
  page with Chromium to `dist/mustafa_gilor_cv.pdf`. Check the two A4 pages after content
  changes. The print rules in `src/styles/cv.css` start page two at Netaş.
  Role details appear only on the web. In development the CV button opens the browser print dialog.
- `tools/x86/build.py` reads the printed text back out of the page, generates C++ and a linker
  script, builds `dist/site.elf`, single-steps it under gdb and writes `dist/program.json`.
- The generated `print()` function writes each section to stdout in chunks of up to 32 bytes.
  `tools/x86/verify.js` checks the browser interpreter against gdb at every step, validates
  saved return addresses and checks that the writes cover each visible section in order.
- `public/js/site.js` maps words to byte offsets in those chunks. The opening runs through
  the last write in About. Scrolling then moves the debugger through the recorded execution.
  During each write the cursor moves through the buffer while the instruction pointer stays on `syscall`.

## Third-party components

The BSD-3-Clause license in `LICENSE` covers my own content only. These parts keep their own licenses:

- [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) and
  [IBM Plex Sans](https://github.com/IBM/plex), under the SIL Open Font License 1.1.
