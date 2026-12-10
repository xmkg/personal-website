# personal-website

Source code of my personal website: https://mustafagilor.com

The page is the output of a small x86-64 Linux program. Each section of the page is a function in
`site.elf` that `write()`s its text, and the page runs that binary in a debugger view in the browser.

## Editing

The text lives in `src/content/*.md`, one file per section. The front matter sets the function name
(`fn`), the address its text is loaded at (`at`) and how many bytes are reserved for it (`size`).

```sh
npm install
npm run dev       # edit text and layout (the debugger panels stay empty)
npm run build     # render the page, compile site.elf, check the interpreter against gdb
npm run preview   # serve dist/ with the program running
```

`npm run build` needs `clang++`, `ld.lld`, `llvm-objdump` and `gdb` (on Windows: LLVM on `PATH`,
and gdb inside WSL). CI installs them and deploys `master` to GitHub Pages.

## How it fits together

- `src/pages/index.astro` renders the sections into `dist/index.html`.
- `tools/x86/build.py` reads the printed text back out of the page, generates C++ and a linker
  script, builds `dist/site.elf`, single-steps it under gdb and writes `dist/program.json`.
- `public/js/emu.js` is the x86-64 interpreter the page runs the binary with;
  `tools/x86/verify.js` fails the build if it differs from gdb on any step.
- `public/js/site.js` draws the debugger: code, source, registers, memory, stack and the `(gdb)` prompt.

## Third-party components

The BSD-3-Clause license in `LICENSE` covers my own content only. These parts keep their own licenses:

- [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) and
  [IBM Plex Sans](https://github.com/IBM/plex), under the SIL Open Font License 1.1.
