(() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const hx = (n, w) => n.toString(16).padStart(w, '0');
  const esc = (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c;
  const escs = (s) => String(s).replace(/[&<>]/g, esc);
  const root = document.documentElement;
  if (!root.classList.contains('js')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- stdout: wrap words; each knows its byte offset (same normalisation as build.py) ---------- */
  const secs = [...document.querySelectorAll('.sec[data-fn]')].map((el) => {
    const words = [], parts = [];
    let base = 0;
    el.querySelectorAll('[data-out]').forEach((part) => {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      const norm = nodes.map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
      let cur = 0, byte = base;
      for (const node of nodes) {
        const frag = document.createDocumentFragment();
        for (const tok of node.textContent.split(/(\s+)/)) {
          if (!tok) continue;
          if (/\S/.test(tok)) {
            const at = norm.indexOf(tok, cur);
            // Normalization only leaves ASCII spaces between tokens.
            byte += at - cur;
            cur = at + tok.length;
            const sp = document.createElement('span');
            sp.className = 'w'; sp.textContent = tok; sp.dataset.t = tok;
            const bytes = enc.encode(tok).length;
            sp.dataset.b = byte; sp.dataset.l = bytes;
            byte += bytes;
            frag.append(sp); words.push(sp);
          } else frag.append(tok);
        }
        node.replaceWith(frag);
      }
      const length = enc.encode(norm).length;
      parts.push({ part, base, length });
      base += length + 1;   // parts are joined with '\n'
    });
    return { el, name: el.dataset.fn, at: parseInt(el.dataset.at, 16), words, parts, hidden: el.hasAttribute('data-hidden') };
  });
  const vis = secs.filter((s) => !s.hidden);

  const $ = (id) => document.getElementById(id);
  const codeEl = $('code'), srcEl = $('src'), memEl = $('mem'), memH = $('memh'), stackEl = $('stack');
  const fnEl = $('fn'), srcH = $('srch');
  const regEls = [...document.querySelectorAll('[data-regs]')];
  const toolbar = document.querySelector('.keys');
  new ResizeObserver(() => {
    root.style.setProperty('--keysH', toolbar.offsetHeight + 'px');
  }).observe(toolbar);

  function unavailable() {
    root.classList.remove('armed', 'js', 'booting');
    $('c64').hidden = true;
    document.querySelector('.out').classList.remove('opening', 'scrubbing');
  }
  let beginIntro;
  if (root.classList.contains('booting')) {
    preparePortrait();
    playLoader(() => beginIntro);
  }

  // A low-resolution, four-tone Bayer screen over the original photo during boot.
  function preparePortrait() {
    const photo = document.querySelector('.portrait img');
    const canvas = document.querySelector('.portrait canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const paint = () => {
      const { width, height } = canvas;
      ctx.drawImage(photo, 0, 0, width, height);
      const frame = ctx.getImageData(0, 0, width, height);
      const pixels = frame.data;
      const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const palette = [[16, 15, 17], [92, 70, 51], [194, 153, 102], [244, 230, 202]];
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        const threshold = bayer[(y % 4) * 4 + x % 4] / 16;
        pixels.set(palette[Math.floor(pixels[i] * 3 / 255 + threshold)], i);
      }
      ctx.putImageData(frame, 0, 0);
    };
    if (photo.naturalWidth) paint();
    else photo.addEventListener('load', paint, { once: true });
  }
  if (!window.X86) { unavailable(); return; }
  fetch($('main').dataset.program).then((r) => r.json()).then(boot).catch(unavailable);

  // Let Chrome process input and paint between the heavier startup phases.
  const yieldTask = () => window.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));
  async function boot(P) {
    if (!root.classList.contains('js')) return;
    const img = X86.image(P.segments), orig = new Map(img);
    const fns = P.functions;
    // Match a function's machine code and its output buffer to the same tint.
    const blockAt = new Map(), blockByName = new Map();
    const starts = new Set(), ends = new Set();
    fns.forEach(fn => {
      const block = 'block-' + fn.name;
      blockByName.set(fn.name, block);
      starts.add(fn.addr); ends.add(fn.end - 1);
      for (let a = fn.addr; a < fn.end; a++) blockAt.set(a, block);
      const data = P.sections.find((section) => section.name === '.' + fn.name);
      if (data) {
        starts.add(data.addr); ends.add(data.addr + data.size - 1);
        for (let a = data.addr; a < data.addr + data.size; a++) blockAt.set(a, block);
      }
    });
    const insnAt = new Map(P.insns.map((i) => [i.a, i]));
    const fnByName = (n) => fns.find((f) => f.name === n);
    const fnAt = (a) => fns.find((f) => a >= f.addr && a < f.end);
    const symbolize = (v) => { const f = fnAt(v); return f ? `${f.name}+0x${hx(v - f.addr, 1)}` : ''; };
    const inFn = (pc, name) => { const f = fnByName(name); return f && pc >= f.addr && pc < f.end; };
    const text = P.sections.find((s) => s.name === '.text');
    const region = (a) => {
      if (a >= 0x400000 && a < text.addr) return 'ELF header';
      const s = P.sections.find((s) => a >= s.addr && a < s.addr + Math.max(s.size, 1));
      if (s) return s.name;
      return a >= 0x7ffffffde000 && a < 0x7ffffffff000 ? '[stack]' : 'unmapped';
    };
    secs.forEach((s) => {
      const d = P.sections.find((x) => x.name === '.' + s.name);
      s.len = d ? d.size - 1 : 0;   // a C string: the NUL is not written
      s.el.querySelector('.call').innerHTML = `print(<i>0x${hx(s.at, 1)}</i>, ${s.len})`;
    });

    // self-check: every word on the page must be the bytes the program writes
    secs.forEach((s) => s.words.forEach((w) => {
      const b = []; for (let i = 0; i < +w.dataset.l; i++) b.push(img.get(s.at + +w.dataset.b + i));
      if (dec.decode(new Uint8Array(b)) !== w.dataset.t) console.warn('stdout/byte mismatch', s.name, w.dataset.t);
    }));

    await yieldTask();
    /* ---------- code and source panels ---------- */
    const lines = new Map(), bps = new Set();
    for (const f of fns) {
      const l = document.createElement('li'); l.className = 'lbl'; l.textContent = `${f.name}:`; codeEl.append(l);
      for (const i of P.insns.filter((i) => i.f === f.name && i.t !== 'int3')) {
        const li = document.createElement('li');
        const by = i.b.match(/../g).slice(0, 5).join(' ').padEnd(15);
        li.innerHTML = `<span class="bp"></span><span class="a">${hx(i.a, 6)}</span> <span class="b">${by}</span> ${escs(i.t)}`;
        codeEl.append(li); lines.set(i.a, li);
        li.addEventListener('click', () => toggleBp(i.a));
      }
    }
    function toggleBp(a, on = !bps.has(a)) {
      on ? bps.add(a) : bps.delete(a);
      lines.get(a)?.classList.toggle('brk', on);
      mapBreakpoints();
      return on;
    }
    srcEl.innerHTML = P.source.map((t, n) => `<li><span class="n">${String(n + 1).padStart(2)}</span> ${escs(t) || ' '}</li>`).join('');
    const srcLines = [...srcEl.children];

    /* ---------- the run, as the interpreter executes it ---------- */
    const MAX_STEPS = 50000;
    const snap = (m, previous) => ({
      pc: Number(m.pc), r: m.r.slice(), fl: m.fl, halt: m.halt,
      frames: m.frames.slice().reverse(),
      // The output loop never changes the stack. Share its snapshots across iterations.
      st: previous?.r[4] === m.r[4] ? previous.st : m.stack(6)
    });
    const sectionAt = addr => secs.find(s => addr >= s.at && addr < s.at + s.len);
    let T = [], WR = [];
    function record() {
      const m = new X86.Machine(img, P.init);
      T = [snap(m)];
      while (!m.halt && m.steps < MAX_STEPS) {
        m.step();
        T.push(snap(m, T.at(-1)));
      }
      WR = m.out;
      let from = 0;
      vis.forEach((s, i) => {
        s.chunks = WR.filter(w => w.fd === 1 && sectionAt(w.addr) === s && w.step >= from);
        s.from = from;
        s.write = s.chunks[0]?.step ?? -1;
        s.lastWrite = s.chunks.at(-1)?.step ?? -1;
        if (!s.chunks.length) { s.to = from; return; }
        let to = s.lastWrite + 1;
        while (to < T.length && !inFn(T[to].pc, 'main')) to++;
        if (i === vis.length - 1) to = T.length;
        s.to = to; from = to;
      });
    }
    await yieldTask();
    record();
    await yieldTask();
    if (!root.classList.contains('js')) return;
    root.classList.add('armed');

    /* ---------- where we are: the reading line, or the debugger ---------- */
    // Word positions are kept relative to the top of stdout, so anything that moves stdout as a whole
    // (bars changing height, the boot overlay) can't shift the reading line against the text.
    let geo = null, controls = [];
    let scrollStops = [];
    const outEl = document.querySelector('.out');
    const outTop = () => outEl.getBoundingClientRect().top;
    function measure() {
      const o = outTop(), docH = document.documentElement.scrollHeight - (o + scrollY);
      controls = [...outEl.querySelectorAll('.bytes,.call,.range,.diagram')].map(el =>
        ({ el, top: el.getBoundingClientRect().top - o }));
      geo = vis.map((s) => {
        // Map each visible line to the byte span it prints. Folded details consume
        // their hidden bytes at the end of their summary, without adding scroll distance.
        const rows = [];
        for (const word of s.words) {
          const rect = word.getBoundingClientRect();
          if (!rect.height) continue;
          const top = rect.top - o;
          let row = rows.at(-1);
          if (!row || top >= row.bottom - 1) {
            row = { top, bottom: rect.bottom - o, first: +word.dataset.b };
            rows.push(row);
          }
          row.last = +word.dataset.b + +word.dataset.l;
        }
        const A = s.el.getBoundingClientRect().top - o;
        return { A, B: rows[0].top, C: rows.at(-1).bottom, rows };
      });
      geo.forEach((g, i) => { g.D = i + 1 < geo.length ? geo[i + 1].A : docH; });
      // The timeline tracks the viewport, independently of the stdout reveal line.
      // Match the browser's rounded anchor targets. Near the footer some sections
      // can't reach the sticky header, so span the remaining rail to the page end.
      const margin = parseFloat(getComputedStyle(vis[0].el).scrollMarginTop) || 0;
      const maxScroll = document.documentElement.scrollHeight - innerHeight;
      scrollStops = geo.map((g, i) => ({
        page: i ? Math.round(g.A + o + scrollY - margin) : 0, rail: g.A
      })).filter(stop => stop.page < maxScroll);
      scrollStops.push({ page: maxScroll, rail: docH });
      geo.forEach((g, i) => { segments[i].style.flex = `${g.D - g.A} 1 0px`; });
      mapBreakpoints();
    }

    // Scrub the real instructions between successive writes as well as the
    // buffer within each syscall. No extra machine states are invented.
    function chunkPosition(s, offset) {
      const i = s.chunks.findIndex(w => w.addr + w.len > s.at + offset);
      if (i < 0) return { k: s.lastWrite, q: 1 };
      const w = s.chunks[i], prev = s.chunks[i - 1];
      const distance = s.at + offset - w.addr;
      const setup = prev ? w.len * 0.35 : 0;
      if (setup && distance < setup) {
        const steps = w.step - prev.step - 1;
        return { k: prev.step + 1 + Math.floor(steps * distance / setup), q: 0 };
      }
      return { k: w.step, q: (distance - setup) / (w.len - setup) };
    }
    const readingFraction = 0.76;
    function fromScroll() {
      if (!geo) measure();
      const h = innerHeight, maxY = document.documentElement.scrollHeight - h;
      const tail = Math.max(0, h * (1 - readingFraction) - (maxY - scrollY));
      // At the top, match the intro's final write regardless of viewport height.
      // Let the normal reading line catch up on short screens. On tall screens,
      // gradually release the offset while scrolling through About.
      const normal = h * readingFraction - outTop();
      const introEnd = geo[0].C;
      const ahead = Math.max(0, normal - scrollY - introEnd);
      const blend = Math.min(1, Math.max(0, scrollY) / Math.max(1, geo[0].D - geo[0].A));
      const line = Math.max(introEnd, normal - ahead * (1 - blend)) + tail + (scrollY >= maxY ? 1 : 0);
      for (const { el, top } of controls) el.classList.toggle('ahead', top > line);
      let i = 0; while (i < vis.length - 1 && line >= geo[i + 1].A) i++;
      const s = vis[i], g = geo[i];
      if (s.write < 0) return { k: Math.min(s.from, T.length - 1), q: 0 };
      const span = (a, b, x) => Math.min(1, Math.max(0, (x - a) / Math.max(1, b - a)));
      if (line < g.B) { const n = s.write - s.from; return { k: s.from + Math.min(n - 1, Math.floor(span(g.A, g.B, line) * n)), q: 0 }; }
      if (line < g.C) {
        let lo = 0, hi = g.rows.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (g.rows[mid].top <= line) lo = mid + 1; else hi = mid;
        }
        const row = g.rows[lo - 1];
        const ratio = span(row.top, row.bottom, line);
        return chunkPosition(s, row.first + ratio * (row.last - row.first));
      }
      const n = s.to - s.lastWrite - 1, f = span(g.C, g.D, line);
      if (i === vis.length - 1 && f >= 1) return { k: T.length - 1, q: 1 };
      return { k: s.lastWrite + 1 + Math.min(n - 1, Math.floor(f * n)), q: 1 };
    }

    let live = null;   // {m, prev, trail}: the debugger is driving
    function pendingWrite(s) {
      if (s.halt || insnAt.get(s.pc)?.t !== 'syscall' || s.r[0] !== 1n || s.r[7] !== 1n) return null;
      return { fd: 1, addr: Number(s.r[6]), len: Math.min(Number(s.r[2]), 65536) };
    }
    function view() {
      if (live) {
        const s = snap(live.m), w = pendingWrite(s);
        return { s, prev: live.prev, trail: live.trail, writes: live.m.out,
          partial: w ? { w, q: live.progress ?? 0 } : null };
      }
      const pos = fromScroll(), k = Math.min(pos.k, T.length - 1);
      const w = WR.find((w) => w.step === k);
      return { k, s: T[k], prev: k > 0 ? T[k - 1] : null, trail: [T[k - 1], T[k - 2], T[k - 3]].filter(Boolean),
        writes: WR.filter((w) => w.step < k), partial: w ? { w, q: pos.q } : null };
    }

    /* ---------- stdout: what has been written ---------- */
    const found = new Map();   // hidden sections stay lit once something wrote them
    let tip = null;
    let partialWord = null, lastRead = -1;
    function showPrefix(read) {
      if (read === lastRead) return;
      lastRead = read;
      if (partialWord) partialWord.textContent = partialWord.textContent;
      partialWord = read > 0 && vis[0].words.find(w =>
        +w.dataset.b < read && +w.dataset.b + +w.dataset.l > read);
      if (!partialWord) return;
      const text = partialWord.textContent;
      const bytes = enc.encode(text).subarray(0, read - +partialWord.dataset.b);
      const prefix = document.createElement('span');
      prefix.className = 'printed-prefix';
      prefix.textContent = new TextDecoder().decode(bytes, { stream: true });
      partialWord.replaceChildren(prefix, text.slice(prefix.textContent.length));
    }
    function drawOut(v) {
      const cov = new Map(secs.map((s) => [s, found.get(s) ? found.get(s).slice() : new Uint8Array(s.len)]));
      const mark = (addr, n) => {
        for (const s of secs) {
          const a = Math.max(addr, s.at), b = Math.min(addr + n, s.at + s.len);
          for (let x = a; x < b; x++) cov.get(s)[x - s.at] = 1;
        }
      };
      v.writes.forEach((w) => mark(w.addr, w.len));
      if (v.partial) mark(v.partial.w.addr, Math.round(v.partial.q * v.partial.w.len));
      for (const s of secs) {
        const c = cov.get(s);
        if (s.hidden && c.some(Boolean)) {
          found.set(s, c.slice());
          if (s.el.hidden) { s.el.hidden = false; geo = null; }
        }
        const key = c.join('');
        if (s.key === key) continue;
        s.key = key;
        s.lastWord = null;
        for (const w of s.words) {
          const b = +w.dataset.b, l = +w.dataset.l;
          let lit = true; for (let i = b; i < b + l; i++) if (!c[i]) { lit = false; break; }
          w.classList.toggle('wr', lit);
          if (lit) s.lastWord = w;
        }
      }
      const last = vis.findLast(s => s.lastWord)?.lastWord;
      if (live) {
        // Diagrams and controls have no output bytes. Reveal them as stdout passes them.
        for (const { el } of controls) {
          el.classList.toggle('ahead', !last || Boolean(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        }
      }
      const edge = !runTimer && !v.s.halt && live?.progress == null && !live?.feedback?.write ? last : null;
      if (edge !== tip) {
        tip?.classList.remove('tip');
        tip = edge || null;
        tip?.classList.add('tip');
      }
      outEl.classList.toggle('scrubbing', !v.s.halt);
      outEl.classList.toggle('exited', v.s.halt?.exit === 0);
      const opening = Boolean(live?.opening && live.until);
      outEl.classList.toggle('opening', opening);
      outEl.classList.toggle('intro-paused', Boolean(live?.opening && !opening));
      const printed = opening ? cov.get(vis[0]).indexOf(0) : -1;
      if (opening) {
        const progress = printed < 0 ? 1 : Math.min(1, printed / live.taglineEnd);
        vis[0].el.style.setProperty('--unprinted', (1 - progress) * 100 + '%');
      }
      showPrefix(printed);
    }
    // words show what is in memory now, so patched bytes change the page
    function syncWords() {
      for (const s of secs) for (const w of s.words) {
        const b = []; for (let i = 0; i < +w.dataset.l; i++) b.push(img.get(s.at + +w.dataset.b + i));
        const t = dec.decode(new Uint8Array(b));
        if (w.textContent !== t) w.textContent = t;
        w.classList.toggle('pt', t !== w.dataset.t);
      }
    }

    /* ---------- registers, stack, memory ---------- */
    const DISPLAY = ['rax', 'rbx', 'rcx', 'rdx', 'rsi', 'rdi', 'rbp', 'rsp', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
    const regOf = (s, n) => (n === 'rip' ? BigInt(s.pc) : s.r[X86.NUM[n]]);
    const FLAGS = [['CF', 0], ['PF', 2], ['ZF', 6], ['SF', 7], ['IF', 9], ['OF', 11]];
    const flagsText = (f) => FLAGS.filter(([, b]) => f & (1n << BigInt(b))).map(([n]) => n).join(' ');
    function drawRegs(v, panel) {
      const cell = (n) => {
        const value = hx(regOf(v.s, n), 16);
        const previous = live?.feedback && v.prev ? hx(regOf(v.prev, n), 16) : value;
        const digits = value === previous ? value : Array.from(value, (digit, i) =>
          digit === previous[i] ? digit : `<span class="ch">${digit}</span>`).join('');
        return `<span data-reg="${n}"><span class="k">${n.padEnd(3)}</span> ${digits}</span>`;
      };
      let t = '';
      for (let r = 0; r < 8; r++) t += cell(DISPLAY[r]) + '   ' + cell(DISPLAY[r + 8]) + '\n';
      t += cell('rip') + `   <span class="k">fl </span> ${flagsText(v.s.fl)}`;
      panel.innerHTML = t;
    }
    function drawStack(v) {
      stackEl.innerHTML = v.s.st.map(([a, val]) => {
        const s = symbolize(Number(val));
        return `<span class="o">${hx(a, 12)}</span> <span data-slot="${a}">${hx(val, 16)}</span>${s ? ` <span class="s ${blockAt.get(Number(val))}">${s}</span>` : ''}`;
      }).join('\n');
    }
    function framePCs(s) { return [s.pc, ...s.frames.map(f => f.pc)]; }
    function drawFrames(s) {
      const frames = $('frames');
      $('frame-sp').textContent = 'rsp 0x' + hx(s.r[4], 12);
      const pcs = framePCs(s);
      const signature = pcs.map(pc => fnAt(pc)?.name).join('/');
      const changed = frames.dataset.path !== signature;
      frames.dataset.path = signature;
      frames.innerHTML = pcs.map((pc, i) =>
        `<span class="o">#${i}  0x${hx(pc, 6)}</span>  <span class="s ${blockAt.get(pc) || ''}">${fnAt(pc)?.name ?? '??'}()</span>`).join('\n');
      if (changed && live && !reduce) frames.animate([
        { opacity: .6, transform: 'translateY(-3px)' }, { opacity: 1, transform: 'none' }
      ], { duration: 145 });
    }

    // A syscall is atomic in the interpreter. Only its presentation has intermediate positions.
    function outputPosition(v) {
      const write = v.partial?.w ?? live?.feedback?.write;
      const sec = write ? sectionAt(write.addr) :
        framePCs(v.s).map(pc => secs.find(x => inFn(pc, x.name))).find(Boolean);
      if (!sec) return null;
      const chunk = write ?? v.writes.findLast(w => sectionAt(w.addr) === sec);
      const count = chunk ? Math.round(chunk.len * (v.partial?.q ?? 1)) : 0;
      const read = chunk ? chunk.addr + count - sec.at : 0;
      return { sec, chunk, read };
    }
    let currentWord = null;
    function drawStream(pos) {
      const stream = $('stream');
      const sec = pos?.sec;
      stream.textContent = sec ? `stdout  ${sec.name}  ${pos.read} / ${sec.len} B` : 'stdout  —';
      stream.style.setProperty('--done', (sec ? 100 * pos.read / sec.len : 0) + '%');
      const word = live && pos?.chunk && (live.progress != null || live.feedback?.write)
        ? sec.words.find(w => +w.dataset.b + +w.dataset.l >= pos.read) : null;
      if (word !== currentWord) {
        currentWord?.classList.remove('printing');
        word?.classList.add('printing');
        currentWord = word;
      }
    }
    let memSel = null, memBase = 0, nib = null, selection = null;
    const memoryRows = () => Math.max(6, Math.floor((memEl.clientHeight - 16) / 19) || 14);
    function drawMem(base, o) {
      memBase = base;
      const rows = memoryRows();
      const feedback = live?.feedback;
      let t = '';
      for (let r = 0; r < rows; r++) {
        const a = base + r * 8;
        let h = '', s = '';
        for (let c = 0; c < 8; c++) {
          const ad = a + c, b = img.get(ad);
          if (b === undefined) { h += ' ..'; s += ' '; continue; }
          const block = blockAt.get(ad);
          let cls = block ? 'x ' + block : 'x';
          if (starts.has(ad)) cls += ' block-start';
          if (ends.has(ad)) cls += ' block-end';
          if (feedback?.entered && starts.has(ad) && block === blockByName.get(feedback.entered)) cls += ' entered';
          if (o.pulse && ad >= o.pulse[0] && ad < o.pulse[1]) cls += ' pulse';
          if (ad === memSel) cls += ' sel';
          else if (o.selected?.some(r => ad >= r.start && ad < r.end)) cls += ' on';
          else if (o.pc && ad >= o.pc[0] && ad < o.pc[1]) cls += ' pc';
          else if (o.heat && o.heat.has(ad)) cls += ' h' + o.heat.get(ad);
          else if (o.rd && ad >= o.rd[0] && ad < o.rd[1]) cls += ' rd';
          else cls += ad >= text.addr && ad < text.addr + text.size ? ' c' : b === 0 ? ' z' : b >= 0x80 ? ' hi' : b >= 0x20 && b < 0x7f ? ' t' : '';
          if (orig.get(ad) !== b) cls += ' pt';
          h += `<span class="${cls}" data-a="${ad}"> ${hx(b, 2)}</span>`;
          s += `<span class="${cls}" data-a="${ad}">${b >= 0x20 && b < 0x7f ? esc(String.fromCharCode(b)) : '.'}</span>`;
        }
        t += `<span class="o">${hx(a, 6)}</span>${h}  ${s}\n`;
      }
      memEl.innerHTML = t;
    }
    const insnLen = (pc) => (insnAt.get(pc) ? insnAt.get(pc).b.length / 2 : 1);

    const motion = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
    /* ---------- draw ---------- */
    const announcement = $('execution-status');
    const hasMemoryPane = matchMedia('(min-width:900px)');
    const hasSourcePane = matchMedia('(min-width:1240px)');
    const grid = document.querySelector('.grid');
    let activeSection;
    let lastPc = -1, queued = false;
    function draw() {
      queued = false;
      const v = view(), s = v.s;
      drawOut(v);
      const pos = outputPosition(v);
      if (activeSection !== pos?.sec) {
        activeSection = pos?.sec;
        grid.style.setProperty('--active-signal', activeSection?.accent || 'var(--cyan)');
      }
      drawStream(pos);
      drawTimeline(v, pos);
      if (hasSourcePane.matches && s.pc !== lastPc) {
        lines.forEach((li) => li.classList.remove('cur'));
        const li = lines.get(s.pc);
        if (li && !s.halt) { li.classList.add('cur'); codeEl.scrollTop = li.offsetTop - codeEl.clientHeight / 2; }
        fnEl.textContent = symbolize(s.pc);
        srcLines.forEach((l) => l.classList.remove('cur'));
        const ln = insnAt.get(s.pc)?.l;
        if (ln && srcLines[ln - 1]) { srcLines[ln - 1].classList.add('cur'); srcEl.scrollTop = srcLines[ln - 1].offsetTop - srcEl.clientHeight / 2; srcH.textContent = `site.cpp:${ln}`; }
        lastPc = s.pc;
      }
      const status = s.halt ? (s.halt.sig ? `killed by ${s.halt.sig}` : `exited ${s.halt.exit}`) : live && !runTimer ? 'stopped' : 'running';
      if (v.s.pc !== v.prev?.pc) $('toolbar-pc').textContent = '0x' + hx(s.pc, 6);
      const position = symbolize(s.pc) || '0x' + hx(s.pc, 6);
      const message = live && status !== 'running' ? status + ' · ' + position : '';
      if (announcement.textContent !== message) announcement.textContent = message;
      if (!hasMemoryPane.matches) return;
      drawRegs(v, regEls[hasSourcePane.matches ? 0 : 1]);
      drawFrames(s);
      if (hasSourcePane.matches) drawStack(v);
      const heat = new Map();
      v.trail.forEach((t, i) => { for (let a = t.pc; a < t.pc + insnLen(t.pc); a++) if (!heat.has(a)) heat.set(a, i + 1); });
      if (memSel !== null) {
        memH.textContent = `0x${hx(memSel, 1)} · ${region(memSel)}${nib !== null ? ` · ${hx(nib, 1)}_` : ''}`;
        drawMem(memBase, { heat });
      } else if (selection) {
        const { ranges, backwards } = selection;
        const first = ranges[0], last = ranges.at(-1);
        const length = memoryRows() * 8;
        const aligned = first.start & ~7;
        const fits = last.end <= aligned + length;
        const focus = fits || backwards ? first.start : last.end - 1;
        let base = memBase;
        // Leave the viewport still whenever the selected bytes already fit.
        if (first.start < base || last.end > base + length) {
          base = fits
            ? Math.max((last.end - length + 7) & ~7, aligned - 24, first.section.at)
            : backwards ? aligned : (focus & ~7) - length + 8;
        }
        const section = fits || backwards ? first.section : last.section;
        memH.textContent = `0x${hx(focus, 1)} · ${section.name} · ${selection.bytes} B`;
        drawMem(base, { selected: ranges });
      } else if (pos && !s.halt) {
        const { sec, read, chunk } = pos;
        const cursor = sec.at + read;
        const hot = new Map();
        for (let a = Math.max(sec.at, cursor - 12); a < cursor; a++) hot.set(a, a >= cursor - 4 ? 1 : a >= cursor - 8 ? 2 : 3);
        const base = chunk?.addr ?? sec.at;
        memH.textContent = `0x${hx(base, 1)} · ${sec.name}`;
        drawMem(Math.max(sec.at, (base - 8) & ~7), { rd: [sec.at, cursor], heat: hot,
          pc: v.partial ? [cursor, cursor + 1] : null,
          pulse: live?.progress != null && chunk ? [Math.max(chunk.addr, cursor - 4), cursor] : null });
      } else {
        memH.textContent = `0x${hx(s.pc, 1)} · ${region(s.pc)}`;
        drawMem(Math.max(0x400000, (s.pc - 24) & ~7), { pc: s.halt ? null : [s.pc, s.pc + insnLen(s.pc)], heat });
      }
    }
    const req = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    addEventListener('scroll', () => { release(); req(); }, { passive: true });
    addEventListener('resize', () => { geo = null; lastPc = -1; req(); });
    // anything that changes the height of stdout (fonts, open details, revealed sections) moves the words
    new ResizeObserver(() => { geo = null; req(); }).observe(outEl);
    document.fonts && document.fonts.ready.then(() => { geo = null; req(); });

    /* ---------- the debugger ---------- */
    let runTimer = null;
    function release() {
      if (!live) return;
      clearTimeout(runTimer);
      runTimer = null;
      live = null;
      lastPc = -1;
      req();
    }
    addEventListener('wheel', () => release(), { passive: true });
    addEventListener('touchmove', () => release(), { passive: true });

    let feedbackTimer = null;
    function liveStep() {
      const m = live.m, before = snap(m), n = m.out.length;
      const ok = m.step();
      live.prev = before; live.trail = [before, ...live.trail].slice(0, 3);
      const write = m.out[n];
      if (write) {
        const machine = live, next = fnAt(Number(m.pc));
        machine.feedback = { write, entered: next && next !== fnAt(before.pc) ? next.name : null };
        clearTimeout(feedbackTimer);
        feedbackTimer = setTimeout(() => { machine.feedback = null; req(); }, 560);
      } else live.feedback = null;
      return ok;
    }
    function runIntro(until) {
      let speed = 2;
      let count = 0;
      const schedule = ms => {
        runTimer = setTimeout(tick, ms / speed);
        req();
      };
      const tick = () => {
        // Batch loop bookkeeping, but check every instruction for breakpoints.
        for (let i = 0; i < (reduce ? 256 : 32); i++) {
          const m = live.m, pc = Number(m.pc);
          // Display the call site or saved return address before it leaves the pane.
          if (i && motion.matches && /^(call|ret)\b/.test(insnAt.get(pc)?.t)) {
            return schedule(85);
          }
          if (!reduce && insnAt.get(pc)?.t === 'syscall' && m.r[0] === 1n && m.r[7] === 1n) {
            const len = Math.max(1, Number(m.r[2]));
            if ((live.progress ?? 0) < 1 && len <= 32) {
              const offset = Math.round((live.progress ?? 0) * len);
              const read = Number(m.r[6]) - vis[0].at + offset;
              if (read === live.taglineEnd) speed = 16;
              // Batch the body at high speed to avoid the browser's minimum timer delay.
              const bytes = Math.min(len - offset, speed / 2);
              live.progress = (offset + bytes) / len;
              return schedule(bytes * live.introDelay(read + bytes));
            }
          }
          live.progress = null;
          const running = liveStep();
          const next = Number(m.pc);
          if (!running || ++count >= MAX_STEPS || bps.has(next) || (until && until())) {
            live.until = null; runTimer = null; req(); return;
          }
          if (!reduce && (live.feedback?.write || fnAt(pc) !== fnAt(next))) {
            return schedule(live.feedback?.write ? 75 : 180);
          }
        }
        schedule(0);
      };
      tick();
    }
    /* ---------- execution timeline ---------- */
    const timeline = document.querySelector('.timeline');
    const track = timeline.querySelector('.timeline-track');
    const marker = timeline.querySelector('.timeline-pc');
    const stops = timeline.querySelector('.timeline-stops');
    const hint = timeline.querySelector('.timeline-hint');
    for (const button of timeline.querySelectorAll('[data-jump]')) {
      button.addEventListener('click', () => {
        release();
        hint.hidden = true;
        const top = button.dataset.jump === 'top' ? 0 : document.documentElement.scrollHeight;
        scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
        req();
      });
    }
    const segments = vis.map((section, i) => {
      const link = document.createElement('a');
      const name = section.name;
      link.href = '#' + name;
      link.draggable = false;
      link.textContent = name;
      link.classList.add(blockByName.get(name));
      link.setAttribute('aria-label', `${name}() at 0x${hx(fnByName(name).addr, 6)}`);
      link.addEventListener('focus', () => preview(i));
      link.addEventListener('blur', () => { hint.hidden = true; });
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (dragged && e.detail) return;
        release();
        if (i === 0) scrollTo({ top: 0, behavior: 'instant' });
        else section.el.scrollIntoView({ block: 'start', behavior: 'instant' });
        req();
      });
      track.append(link);
      return link;
    });
    timeline.hidden = false;
    const mapHeight = () => geo.at(-1).D - geo[0].A;
    function timelinePosition(value, from, to) {
      const index = scrollStops.findLastIndex(stop => stop[from] <= value);
      if (index < 0) return scrollStops[0][to];
      const a = scrollStops[index], b = scrollStops[index + 1];
      if (!b) return a[to];
      return a[to] + (value - a[from]) / (b[from] - a[from]) * (b[to] - a[to]);
    }
    const percentage = y => 100 * Math.max(0, Math.min(1, (y - geo[0].A) / mapHeight())) + '%';
    function mapBreakpoints() {
      if (!geo) return;
      stops.replaceChildren();
      if (!bps.size) return;
      // A shared print-loop breakpoint can fire hundreds of times. Mark its
      // first hit per section so the rest of the rail stays legible.
      vis.forEach((section, i) => {
        const hit = new Set();
        for (let k = section.from; k < section.to; k++) {
          const pc = T[k].pc;
          if (!bps.has(pc) || hit.has(pc)) continue;
          hit.add(pc);
          const dot = document.createElement('i');
          dot.style.top = percentage(stepY(i, k));
          stops.append(dot);
        }
      });
    }
    function stepY(i, k, bytes) {
      const g = geo[i], s = vis[i];
      if (k < s.write) return g.A + (g.B - g.A) * (k - s.from) / Math.max(1, s.write - s.from);
      if (k > s.lastWrite) return g.C + (g.D - g.C) * (k - s.lastWrite) / Math.max(1, s.to - s.lastWrite);
      const offset = bytes ?? (s.chunks.find(w => w.step >= k)?.addr ?? s.at) - s.at;
      const row = g.rows.findLast(r => r.first <= offset) ?? g.rows[0];
      const fraction = Math.max(0, Math.min(1, (offset - row.first) / (row.last - row.first)));
      return row.top + fraction * (row.bottom - row.top);
    }
    let current = -1, dragged = false, dragStart = null;
    function drawTimeline(v, pos) {
      if (!geo) measure();
      let y = timelinePosition(scrollY, 'page', 'rail');
      if (live && (!live.opening || runTimer)) {
        const k = live.m.steps;
        let i = pos ? vis.indexOf(pos.sec) : vis.findIndex(s => k < s.to);
        if (i < 0) i = vis.length - 1;
        y = v.s.halt?.exit === 0 ? geo.at(-1).D : stepY(i, k, pos?.read);
      }
      marker.style.top = percentage(y);
      const next = Math.max(0, geo.findLastIndex(g => g.A <= y));
      if (current !== next) {
        segments[current]?.removeAttribute('aria-current');
        current = next;
        segments[current].setAttribute('aria-current', 'location');
      }
    }
    function preview(i, y) {
      const name = vis[i].name;
      hint.textContent = `${name}()  0x${hx(fnByName(name).addr, 6)}`;
      hint.style.top = (y ?? segments[i].offsetTop + segments[i].offsetHeight / 2) + 'px';
      hint.hidden = false;
    }
    function scrub(e) {
      if (!geo) measure();
      const rect = track.getBoundingClientRect();
      const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const line = geo[0].A + y / rect.height * mapHeight();
      preview(Math.max(0, geo.findLastIndex(g => g.A <= line)), y);
      if (!dragStart || dragStart.id !== e.pointerId) return;
      if (!dragged && Math.abs(e.clientY - dragStart.y) < 4) return;
      dragged = true;
      scrollTo({ top: timelinePosition(line, 'rail', 'page'), behavior: 'instant' });
    }
    track.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      dragged = false;
      dragStart = { id: e.pointerId, y: e.clientY };
      e.target.setPointerCapture(e.pointerId);
      release();
      scrub(e);
    });
    track.addEventListener('pointermove', scrub);
    track.addEventListener('pointerleave', () => { if (!dragStart) hint.hidden = true; });
    track.addEventListener('lostpointercapture', () => { dragStart = null; hint.hidden = true; });
    track.addEventListener('keydown', e => {
      dragged = false;
      if (e.key === 'Escape') hint.hidden = true;
      const i = segments.indexOf(e.target);
      const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: segments.length - 1 }[e.key];
      if (next == null) return;
      e.preventDefault();
      segments[next]?.focus({ preventScroll: true });
    });

    /* ---------- editing memory ---------- */
    function poke(a, v) {
      if (!img.has(a)) return false;
      img.set(a, v & 0xff);
      syncWords(); record(); lastPc = -1; req();
      return true;
    }
    memEl.addEventListener('click', (e) => {
      const x = e.target.closest('.x[data-a]'); if (!x) return;
      memSel = +x.dataset.a; nib = null; req();
      memEl.focus({ preventScroll: true });
    });
    memEl.addEventListener('blur', () => { memSel = null; nib = null; req(); });
    function memKey(e) {
      if (e.key === 'Escape') { memSel = null; nib = null; req(); return true; }
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
      if (mv) { memSel += mv; nib = null; keepSelVisible(); req(); return true; }
      if (/^[0-9a-f]$/i.test(e.key)) {
        const d = parseInt(e.key, 16);
        if (nib === null) nib = d;
        else { poke(memSel, nib * 16 + d); nib = null; memSel++; keepSelVisible(); }
        req(); return true;
      }
      return false;
    }
    function keepSelVisible() {
      const rows = memoryRows();
      if (memSel < memBase) memBase = memSel & ~7;
      if (memSel >= memBase + rows * 8) memBase = (memSel & ~7) - (rows - 1) * 8;
    }

    // DOM selections use UTF-16 offsets. Convert each endpoint to a byte offset
    // using the same whitespace normalization as the executable's output.
    function selectedOutput() {
      const sel = document.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed) return null;
      const range = sel.getRangeAt(0);
      if (!range.intersectsNode(outEl)) return null;
      const ranges = [];
      for (const section of secs) {
        if (section.el.hidden || !range.intersectsNode(section.el)) continue;
        for (const { part, base, length } of section.parts) {
          if (!range.intersectsNode(part) || !part.getClientRects().length) continue;
          const offset = (node, index, fallback) => {
            if (!part.contains(node)) return fallback;
            const prefix = document.createRange();
            prefix.selectNodeContents(part);
            prefix.setEnd(node, index);
            const text = prefix.toString().trimStart().replace(/\s+/g, ' ');
            return Math.min(length, enc.encode(text).length);
          };
          const start = section.at + base + offset(range.startContainer, range.startOffset, 0);
          const end = section.at + base + offset(range.endContainer, range.endOffset, length);
          if (end <= start) continue;
          const previous = ranges.at(-1);
          // Include the newline between consecutive selected paragraphs.
          if (previous?.section === section && previous.end + 1 === start) previous.end = end;
          else ranges.push({ section, start, end });
        }
      }
      if (!ranges.length) return null;
      const backwards = sel.anchorNode === range.endContainer && sel.anchorOffset === range.endOffset;
      const bytes = ranges.reduce((n, r) => n + r.end - r.start, 0);
      return { ranges, backwards, bytes };
    }
    document.addEventListener('selectionchange', () => {
      const next = selectedOutput();
      if (!next && !selection) return;
      selection = next;
      req();
    });

    secs.forEach((s) => {
      const d = document.createElement('pre'); d.className = 'idump';
      const block = blockByName.get(s.name);
      if (block) s.el.classList.add(block);
      s.accent = getComputedStyle(s.el).getPropertyValue('--signal').trim();
      let t = '';
      for (let i = 0; i < s.len; i += 16) {
        let row = ''; for (let j = i; j < Math.min(i + 16, s.len); j++) row += hx(img.get(s.at + j), 2) + ' ';
        const edges = (i === 0 ? ' block-start' : '') + (i + 16 >= s.len ? ' block-end' : '');
        t += `<span class="o">${hx(s.at + i, 6)}</span> <span class="${block || ''}${edges}">${row.trimEnd()}</span>\n`;
      }
      const bytes = document.createElement('details');
      bytes.className = 'bytes';
      const summary = document.createElement('summary');
      summary.textContent = 'Inspect bytes';
      d.innerHTML = t;
      bytes.append(summary, d);
      s.el.append(bytes);
      bytes.addEventListener('toggle', () => { geo = null; req(); });
    });
    memEl.addEventListener('mouseover', (e) => {
      document.querySelectorAll('.w.on').forEach((w) => w.classList.remove('on'));
      const x = e.target.closest('.x[data-a]'); if (!x) return;
      const a = +x.dataset.a, s = secs.find((s) => a >= s.at && a < s.at + s.len); if (!s) return;
      const w = s.words.find((w) => a - s.at >= +w.dataset.b && a - s.at < +w.dataset.b + +w.dataset.l);
      if (w) w.classList.add('on');
    });
    memEl.addEventListener('mouseleave', () => document.querySelectorAll('.w.on').forEach((w) => w.classList.remove('on')));

    /* ---------- keys ---------- */
    const navKeys = [...document.querySelectorAll('.keys a[href]')];
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || root.classList.contains('booting')) return;
      if (['Escape', 'Tab'].includes(e.key) && live?.opening && live.until) { release(); return; }
      if (e.target === memEl && memSel !== null && memKey(e)) { e.preventDefault(); return; }
      if (e.key === ' ' && e.target.closest?.('button,summary')) return;
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) release();
      if (toolbar.contains(e.target) && /^[1-7]$/.test(e.key)) navKeys[+e.key - 1]?.click();
    });

    // Pace the first two lines, then run through the last About write.
    beginIntro = () => {
      const first = vis[0];
      const endOf = selector => {
        const word = first.el.querySelector(selector);
        return +word.dataset.b + +word.dataset.l;
      };
      const nameEnd = endOf('h1 .w:last-child');
      const taglineEnd = endOf('.tag .w:last-child');
      const introDelay = read => {
        if (read === nameEnd) return 760;
        if (read < nameEnd) return 100;
        if (read < taglineEnd) return 48;
        if (read === taglineEnd) return 900;
        return 12;
      };
      const until = () => live.m.steps >= first.lastWrite + 1;
      live = { m: new X86.Machine(img, P.init), prev: null, trail: [], opening: true, until, taglineEnd, introDelay };
      runIntro(until);
      draw();
    };
    draw();
  }
})();

function playLoader(getIntro) {
  /* ---------- load sequence, then the screen settles into stdout ---------- */
  const root = document.documentElement;
  const box = document.getElementById('c64');
  const out = box.querySelector('pre'), cv = box.querySelector('canvas'), cx = cv.getContext('2d');
  const BARS = ['#ff4fa3', '#4fe3ff', '#ffd36e', '#ff8a3d', '#7a5cff', '#121216', '#e6dfd2', '#0b0b0c'];
  let raster = false, done = false, wake = null;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
  function bars() {
    if (!raster) { cx.fillStyle = '#0b0b0c'; cx.fillRect(0, 0, cv.width, cv.height); return; }
    for (let y = 0; y < cv.height;) { const h = 3 + Math.random() * 14; cx.fillStyle = BARS[(Math.random() * BARS.length) | 0]; cx.fillRect(0, y, cv.width, h); y += h; }
    setTimeout(() => requestAnimationFrame(bars), 45);
  }
  const sleep = (ms) => new Promise((r) => { if (done) return r(); const id = setTimeout(r, ms); wake = () => { clearTimeout(id); r(); }; });
  const lines = [];
  const render = () => {
    out.textContent = lines.join('\n');
    const cursor = document.createElement('span');
    cursor.className = 'cur';
    out.append(cursor);
    out.scrollTop = out.scrollHeight;
  };
  const print = (t = '') => { lines.push(t); render(); };
  async function type(t, ms) { lines.push(''); for (const ch of t) { if (done) break; lines[lines.length - 1] += ch; render(); await sleep(ms); } lines[lines.length - 1] = t; render(); }

  const input = new AbortController();
  function finish() {
    input.abort();
    done = true; raster = false; wake?.();
    try { sessionStorage.setItem('booted', '1'); } catch {}
    root.classList.remove('booting');
    box.hidden = true;
  }

  function skip(e) {
    if (done) return;
    if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
    finish();
  }
  for (const type of ['keydown', 'pointerdown', 'wheel', 'touchstart', 'scroll', 'hashchange'])
    addEventListener(type, skip, { passive: true, signal: input.signal });
  addEventListener('resize', () => {
    size(); if (!raster) bars();
  }, { signal: input.signal });

  (async () => {
    box.hidden = false; size(); bars();
    print('    **** BASIC V1 ****');
    print('');
    print(' 64K RAM SYSTEM  65536 BYTES FREE');
    print('');
    print('READY.');
    await sleep(380);
    await type('LOAD "MUSTAFAGILOR.COM",8,1', 26);
    await sleep(450);
    if (done) return;
    print('');
    print('SEARCHING FOR MUSTAFAGILOR.COM');
    await sleep(420);
    print('LOADING');
    await sleep(500);
    print('READY.');
    await sleep(220);
    await type('RUN', 70);
    await sleep(300);
    if (done) return;

    // Replace the whole BASIC screen with raster bars, then cut directly to stdout.
    box.querySelector('.scr').hidden = true;
    box.querySelector('.hint').hidden = true;
    raster = true; bars();
    await sleep(360);
    if (done) return;
    finish();
    const startIntro = getIntro();
    if (!startIntro || !root.classList.contains('armed') || scrollY || location.hash) return;
    root.classList.add('debugger-in');
    setTimeout(() => root.classList.remove('debugger-in'), 2500);
    startIntro();
  })();
}
