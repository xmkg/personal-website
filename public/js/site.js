(() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const hx = (n, w) => n.toString(16).padStart(w, '0');
  const esc = (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] || c;
  const escs = (s) => String(s).replace(/[&<>]/g, esc);
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- stdout: wrap words; each knows its byte offset (same normalisation as build.py) ---------- */
  const secs = [...document.querySelectorAll('.sec[data-fn]')].map((el) => {
    const words = [];
    let base = 0;
    el.querySelectorAll('[data-out]').forEach((part) => {
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
      const norm = nodes.map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
      let cur = 0;
      for (const node of nodes) {
        const frag = document.createDocumentFragment();
        for (const tok of node.textContent.split(/(\s+)/)) {
          if (!tok) continue;
          if (/\S/.test(tok)) {
            const at = norm.indexOf(tok, cur); cur = at + tok.length;
            const sp = document.createElement('span');
            sp.className = 'w'; sp.textContent = tok; sp.dataset.t = tok;
            sp.dataset.b = base + enc.encode(norm.slice(0, at)).length; sp.dataset.l = enc.encode(tok).length;
            frag.append(sp); words.push(sp);
          } else frag.append(tok);
        }
        node.replaceWith(frag);
      }
      base += enc.encode(norm).length + 1;   // parts are joined with '\n'
    });
    return { el, name: el.dataset.fn, at: parseInt(el.dataset.at, 16), words, hidden: el.hasAttribute('data-hidden') };
  });
  const vis = secs.filter((s) => !s.hidden);

  const $ = (id) => document.getElementById(id);
  const codeEl = $('code'), srcEl = $('src'), memEl = $('mem'), memH = $('memh'), stackEl = $('stack');
  const fnEl = $('fn'), srcH = $('srch'), st = $('st'), sts = $('sts'), buildEl = $('build');
  const gdbIn = $('gdb'), gdbOut = $('gdbout');
  const regEls = [...document.querySelectorAll('[data-regs]')];
  const toolbar = document.querySelector('.keys');
  new ResizeObserver(() => {
    root.style.setProperty('--keysH', toolbar.offsetHeight + 'px');
  }).observe(toolbar);

  function unavailable() {
    root.classList.remove('armed');
    st.textContent = sts.textContent = 'Debugger unavailable · reload to retry';
  }
  if (!window.X86) { unavailable(); return; }
  fetch(new URL('program.json', location.href)).then((r) => r.json()).then(boot).catch(unavailable);

  function boot(P) {
    root.classList.add('armed');
    const img = X86.image(P.segments), orig = new Map(img);
    const fns = P.functions;
    // Match a function's machine code and its output buffer to the same tint.
    const blockAt = new Map(), blockByName = new Map();
    const starts = new Set(), ends = new Set();
    fns.forEach((fn, i) => {
      const block = 'block-' + (i % 7);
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
    const cstr = (a) => { const b = []; while (img.get(a)) b.push(img.get(a++)); return dec.decode(new Uint8Array(b)); };

    secs.forEach((s) => {
      const d = P.sections.find((x) => x.name === '.' + s.name);
      s.len = d ? d.size - 1 : 0;   // a C string: the NUL is not written
      s.el.querySelector('.call').innerHTML = `write(1, <i>0x${hx(s.at, 1)}</i>, ${s.len})`;
    });
    const stamp = cstr(P.build.addr).split(' ');
    buildEl.textContent = `${stamp[1]} ${stamp[2]}`;

    // self-check: every word on the page must be the bytes the program writes
    secs.forEach((s) => s.words.forEach((w) => {
      const b = []; for (let i = 0; i < +w.dataset.l; i++) b.push(img.get(s.at + +w.dataset.b + i));
      if (dec.decode(new Uint8Array(b)) !== w.dataset.t) console.warn('stdout/byte mismatch', s.name, w.dataset.t);
    }));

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
    function toggleBp(a, on = !bps.has(a)) { on ? bps.add(a) : bps.delete(a); lines.get(a)?.classList.toggle('brk', on); return on; }
    srcEl.innerHTML = P.source.map((t, n) => `<li><span class="n">${String(n + 1).padStart(2)}</span> ${escs(t) || ' '}</li>`).join('');
    const srcLines = [...srcEl.children];

    /* ---------- the run, as the interpreter executes it ---------- */
    const snap = (m) => ({ pc: Number(m.pc), r: m.r.slice(), fl: m.fl, st: m.stack(6), halt: m.halt });
    let T = [], WR = [];
    function record() {
      const m = new X86.Machine(img, P.init);
      T = [snap(m)];
      for (;;) { const ok = m.step(); T.push(snap(m)); if (!ok || T.length > 4000) break; }
      WR = m.out;
      let from = 0;
      vis.forEach((s, i) => {
        const w = WR.find((w) => w.addr === s.at && w.step >= from);
        s.from = from; s.write = w ? w.step : -1;
        if (!w) { s.to = from; return; }
        let to = T.findIndex((t, j) => j > s.write && inFn(t.pc, 'main'));
        if (i === vis.length - 1 || to < 0) to = T.length;
        s.to = to; from = to;
      });
    }
    record();

    /* ---------- where we are: the reading line, or the debugger ---------- */
    // Word positions are kept relative to the top of stdout, so anything that moves stdout as a whole
    // (bars changing height, the boot overlay) can't shift the reading line against the text.
    let geo = null;
    const outEl = document.querySelector('.out');
    const outTop = () => outEl.getBoundingClientRect().top;
    function measure() {
      const o = outTop(), docH = document.documentElement.scrollHeight - (o + scrollY);
      geo = vis.map((s) => {
        const tops = s.words.map((w) => w.getBoundingClientRect().top - o);
        const last = s.words[s.words.length - 1].getBoundingClientRect();
        return { A: s.el.getBoundingClientRect().top - o, B: tops[0], C: last.bottom - o, tops };
      });
      geo.forEach((g, i) => { g.D = i + 1 < geo.length ? geo[i + 1].A : docH; });
    }
    const bytesThrough = (s, n) => (n <= 0 ? 0 : Math.min(s.len, +s.words[n - 1].dataset.b + +s.words[n - 1].dataset.l + 1));
    function fromScroll() {
      if (!geo) measure();
      const h = innerHeight, maxY = document.documentElement.scrollHeight - h;
      const tail = Math.min(1, Math.max(0, 1 - (maxY - scrollY) / (0.3 * h)));
      const line = h * (0.7 + 0.3 * tail) + (tail >= 1 ? 1 : 0) - outTop();
      let i = 0; while (i < vis.length - 1 && line >= geo[i + 1].A) i++;
      const s = vis[i], g = geo[i];
      if (s.write < 0) return { k: Math.min(s.from, T.length - 1), q: 0 };
      const span = (a, b, x) => Math.min(1, Math.max(0, (x - a) / Math.max(1, b - a)));
      if (line < g.B) { const n = s.write - s.from; return { k: s.from + Math.min(n - 1, Math.floor(span(g.A, g.B, line) * n)), q: 0 }; }
      if (line < g.C) {
        let lo = 0, hi = g.tops.length; while (lo < hi) { const m = (lo + hi) >> 1; if (g.tops[m] < line) lo = m + 1; else hi = m; }
        return { k: s.write, q: bytesThrough(s, lo) / s.len };
      }
      const n = s.to - s.write - 1, f = span(g.C, g.D, line);
      if (i === vis.length - 1 && f >= 1) return { k: T.length - 1, q: 1 };
      return { k: s.write + 1 + Math.min(n - 1, Math.floor(f * n)), q: 1 };
    }

    let live = null;   // {m, prev, trail}: the debugger is driving
    function view() {
      if (live) return { s: snap(live.m), prev: live.prev, trail: live.trail, writes: live.m.out, partial: null };
      const pos = fromScroll(), k = Math.min(pos.k, T.length - 1);
      const w = WR.find((w) => w.step === k);
      return { k, s: T[k], prev: k > 0 ? T[k - 1] : null, trail: [T[k - 1], T[k - 2], T[k - 3]].filter(Boolean),
        writes: WR.filter((w) => w.step < k), partial: w ? { w, q: pos.q } : null };
    }

    /* ---------- stdout: what has been written ---------- */
    const found = new Map();   // hidden sections stay lit once something wrote them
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
        for (const w of s.words) {
          const b = +w.dataset.b, l = +w.dataset.l;
          let lit = true; for (let i = b; i < b + l; i++) if (!c[i]) { lit = false; break; }
          w.classList.toggle('wr', lit);
        }
      }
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
        return `<span class="k">${n.padEnd(3)}</span> ${digits}`;
      };
      let t = '';
      for (let r = 0; r < 8; r++) t += cell(DISPLAY[r]) + '   ' + cell(DISPLAY[r + 8]) + '\n';
      t += cell('rip') + `   <span class="k">fl </span> ${flagsText(v.s.fl)}`;
      panel.innerHTML = t;
    }
    function drawStack(v) {
      stackEl.innerHTML = v.s.st.map(([a, val]) => {
        const s = symbolize(Number(val));
        return `<span class="o">${hx(a, 12)}</span> ${hx(val, 16)}${s ? ` <span class="s">${s}</span>` : ''}`;
      }).join('\n');
    }
    let memSel = null, memBase = 0, nib = null, hover = null;
    function drawMem(base, o) {
      memBase = base;
      const rows = Math.max(6, Math.floor((memEl.clientHeight - 16) / 19) || 14);
      const feedback = live?.feedback;
      const write = feedback?.write;
      const first = write ? Math.max(base, write.addr) : 0;
      const last = write ? Math.min(base + rows * 8, write.addr + write.len) : 0;
      const elapsed = feedback ? performance.now() - feedback.time : 0;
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
          let timing = '';
          if (ad >= first && ad < last && ad !== memSel) {
            cls += ' write-byte';
            const delay = 65 + 145 * (ad - first) / (last - first) - elapsed;
            timing = ` style="animation-delay:${delay.toFixed(0)}ms"`;
          }
          if (ad === memSel) cls += ' sel';
          else if (o.on && ad >= o.on[0] && ad < o.on[1]) cls += ' on';
          else if (o.pc && ad >= o.pc[0] && ad < o.pc[1]) cls += ' pc';
          else if (o.heat && o.heat.has(ad)) cls += ' h' + o.heat.get(ad);
          else if (o.rd && ad >= o.rd[0] && ad < o.rd[1]) cls += ' rd';
          else cls += ad >= text.addr && ad < text.addr + text.size ? ' c' : b === 0 ? ' z' : b >= 0x80 ? ' hi' : b >= 0x20 && b < 0x7f ? ' t' : '';
          if (orig.get(ad) !== b) cls += ' pt';
          h += `<span class="${cls}" data-a="${ad}"${timing}> ${hx(b, 2)}</span>`;
          s += `<span class="${cls}" data-a="${ad}"${timing}>${b >= 0x20 && b < 0x7f ? esc(String.fromCharCode(b)) : '.'}</span>`;
        }
        t += `<span class="o">${hx(a, 6)}</span>${h}  ${s}\n`;
      }
      memEl.innerHTML = t;
    }
    const insnLen = (pc) => (insnAt.get(pc) ? insnAt.get(pc).b.length / 2 : 1);

    /* ---------- draw ---------- */
    let activeTrace = null;
    let writeTrace = null;
    const announcement = $('execution-status');
    const hasMemoryPane = matchMedia('(min-width:900px)');
    const hasSourcePane = matchMedia('(min-width:1240px)');
    let lastPc = -1, queued = false;
    function draw() {
      queued = false;
      const v = view(), s = v.s;
      drawOut(v);
      if (live?.outputToReveal) {
        const section = live.outputToReveal;
        live.outputToReveal = null;
        if (!section.el.hidden) ownScroll(() => section.el.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' }));
      }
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
      const position = symbolize(s.pc) || '0x' + hx(s.pc, 6);
      const message = live && status !== 'running' ? status + ' · ' + position : '';
      if (announcement.textContent !== message) announcement.textContent = message;
      if (activeTrace) {
        const instruction = insnAt.get(s.pc);
        const ln = instruction?.l;
        activeTrace.querySelector('.instruction').textContent = s.halt ? status :
          [live?.feedback?.write && v.prev && `0x${hx(v.prev.pc, 6)}  syscall → stdout`,
           ln && `site.cpp:${ln}  ${P.source[ln - 1].trim()}`,
           `0x${hx(s.pc, 6)}  ${instruction?.t || position}`].filter(Boolean).join('\n');
        activeTrace.querySelector('button').disabled = Boolean(s.halt);
        if (writeTrace) {
          const { section, paragraph, start, length } = writeTrace;
          const written = v.writes.find((w) => w.fd === 1 && w.addr <= start && w.addr + w.len >= start + length);
          const bytes = Uint8Array.from({ length }, (_, i) => img.get(start + i));
          const sample = bytes.slice(0, 16);
          const preview = `0x${hx(start, 6)}  ${Array.from(sample, b => hx(b, 2)).join(' ')}\n${dec.decode(sample)}`;
          const buffer = activeTrace.querySelector('.buffer-preview');
          if (buffer.textContent !== preview) buffer.textContent = preview;
          paragraph.classList.toggle('write-output', Boolean(written));
          const result = activeTrace.querySelector('.write-result');
          const output = written ? `stdout · ${written.len} bytes\n${dec.decode(bytes)}` :
            `write(1, 0x${hx(section.at, 6)}, ${section.len}) · buffer excerpt`;
          if (result.textContent !== output) result.textContent = output;
        }
      }
      st.textContent = status;
      sts.textContent = s.halt ? status : `rip ${hx(s.pc, 6)} · rax ${s.r[0].toString(16)}`;

      // memory: an edit in progress, a hovered word, the buffer being written, or the code around rip
      if (!hasMemoryPane.matches) return;
      drawRegs(v, regEls[hasSourcePane.matches ? 0 : 1]);
      if (hasSourcePane.matches) drawStack(v);
      const heat = new Map();
      v.trail.forEach((t, i) => { for (let a = t.pc; a < t.pc + insnLen(t.pc); a++) if (!heat.has(a)) heat.set(a, i + 1); });
      const sec = secs.find((x) => inFn(s.pc, x.name));
      if (memSel !== null) {
        memH.textContent = `0x${hx(memSel, 1)} · ${region(memSel)}${nib !== null ? ` · ${hx(nib, 1)}_` : ''}`;
        drawMem(memBase, { heat });
      } else if (writeTrace) {
        const { section, start, length } = writeTrace;
        memH.textContent = `0x${hx(start, 6)} · ${section.name}`;
        drawMem(start & ~7, { on: [start, start + length] });
      } else if (hover) {
        memH.textContent = `0x${hx(hover.a, 1)} · ${hover.s.name}`;
        drawMem(Math.max(hover.s.at, (hover.a - 24) & ~7), { on: [hover.a, hover.a + hover.l] });
      } else if (sec && !s.halt) {
        const done = v.writes.some((w) => w.addr === sec.at);
        const read = v.partial && v.partial.w.addr === sec.at ? Math.round(v.partial.q * sec.len) : done ? sec.len : 0;
        const hot = new Map();
        for (let a = Math.max(0, read - 12); a < read; a++) hot.set(sec.at + a, a >= read - 4 ? 1 : a >= read - 8 ? 2 : 3);
        memH.textContent = `0x${hx(sec.at, 1)} · ${sec.name}`;
        drawMem(Math.max(sec.at, (sec.at + read - 40) & ~7), { rd: [sec.at, sec.at + read], heat: hot, pc: v.partial ? [sec.at + read, sec.at + read + 1] : null });
      } else {
        memH.textContent = `0x${hx(s.pc, 1)} · ${region(s.pc)}`;
        drawMem(Math.max(0x400000, (s.pc - 24) & ~7), { pc: s.halt ? null : [s.pc, s.pc + insnLen(s.pc)], heat });
      }
    }
    const req = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    // Scrolling the page is reading: any scroll the reader makes hands the panels back to the
    // reading line, whatever caused it (wheel, scrollbar, keys, anchors). Scrolls the debugger makes
    // itself, to follow stdout, are marked so they don't.
    let ownScrollUntil = 0;
    const ownScroll = (go) => { ownScrollUntil = performance.now() + (reduce ? 150 : 1200); go(); };
    addEventListener('scrollend', () => { ownScrollUntil = 0; });
    // the reader taking over (scrollbar drag, keys, wheel, touch) ends the debugger's scroll at once
    for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'])
      addEventListener(type, () => { ownScrollUntil = 0; }, { passive: true, capture: true });
    addEventListener('scroll', () => {
      if (live && performance.now() > ownScrollUntil) release(true);
      req();
    }, { passive: true });
    addEventListener('resize', () => { geo = null; lastPc = -1; req(); });
    // anything that changes the height of stdout (fonts, open details, revealed sections) moves the words
    new ResizeObserver(() => { geo = null; req(); }).observe(outEl);
    document.fonts && document.fonts.ready.then(() => { geo = null; req(); });

    /* ---------- the debugger ---------- */
    let runTimer = null;
    const stopRun = () => { clearTimeout(runTimer); runTimer = null; };
    // An open trace panel keeps the debugger while it is on screen; scrolling it away closes it.
    function release(byReader = false) {
      if (!live) return;
      if (activeTrace) {
        if (!byReader) return;
        const r = activeTrace.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) return;
        activeTrace.open = false;   // its toggle handler releases
        return;
      }
      live = null; stopRun(); lastPc = -1; req();
    }
    addEventListener('wheel', () => release(true), { passive: true });
    addEventListener('touchmove', () => release(true), { passive: true });

    function machineAt(k) { const m = new X86.Machine(img, P.init); for (let i = 0; i < k; i++) m.step(); return m; }
    function goLive() {
      if (live) return;
      const v = view();
      live = { m: machineAt(v.k), prev: null, trail: [] };
    }
    let feedbackTimer = null;
    function stepFeedback(before, write) {
      const machine = live;
      const next = fnAt(Number(machine.m.pc));
      machine.feedback = { time: performance.now(), write,
        entered: next && next !== fnAt(before.pc) ? next.name : null };
      clearTimeout(feedbackTimer);
      feedbackTimer = setTimeout(() => { machine.feedback = null; req(); }, 560);
      if (!write || write.fd !== 1) return;
      const section = secs.find((s) => write.addr >= s.at && write.addr < s.at + s.len);
      if (!section) return;
      const preview = activeTrace?.querySelector('.buffer-preview');
      const tint = getComputedStyle(section.el).getPropertyValue('--signal').trim() || 'var(--amber)';
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function light(el, delay, duration) {
        if (!el) return;
        const lit = { backgroundColor: tint, color: 'var(--bg)' };
        const rest = getComputedStyle(el);
        const frames = still ? [lit, lit] : [lit, { backgroundColor: rest.backgroundColor, color: rest.color }];
        el.animate(frames, { delay: still ? 0 : delay, duration: still ? 500 : duration, easing: 'ease-out' });
      }
      light(lines.get(before.pc), 0, 230);
      light(activeTrace?.querySelector('.instruction'), 0, 230);
      if (preview && writeTrace?.section === section) {
        if (still) light(preview, 0, 500);
        else {
          const band = `linear-gradient(100deg, transparent 38%, color-mix(in srgb, ${tint} 38%, transparent) 50%, transparent 62%)`;
          preview.animate(['100% 0', '0% 0'].map(backgroundPosition => ({
            backgroundImage: band, backgroundSize: '300% 100%', backgroundPosition
          })), { delay: 65, duration: 300, easing: 'ease-out' });
        }
      }
      const paragraph = writeTrace?.section === section ? writeTrace.paragraph :
        section.el.querySelector('p[data-out]:not(.note,.tag,.range)') || section.el.querySelector('[data-out]');
      const words = paragraph?.querySelectorAll('.w');
      if (words?.length) {
        const top = words[0].offsetTop;
        for (const word of words) {
          if (word.offsetTop !== top) break;
          light(word, 200, 350);
        }
      }
    }
    function liveStep(manual = false) {
      const m = live.m, before = snap(m), n = m.out.length;
      const ok = m.step();
      live.prev = before; live.trail = [before, ...live.trail].slice(0, 3);
      const write = m.out[n];
      if (manual) stepFeedback(before, write);
      else live.feedback = null;
      // Inline stepping keeps the controls in view. Continuous execution follows stdout.
      if (write && (!manual || !activeTrace)) {
        const section = secs.find((s) => write.addr >= s.at && write.addr < s.at + s.len);
        if (section) live.outputToReveal = section;
      }
      return ok;
    }
    function stepi(n = 1) { stopRun(); goLive(); for (let i = 0; i < n && liveStep(true); i++); req(); }
    function cont(until) {
      stopRun(); goLive();
      let count = 0;
      const tick = () => {
        runTimer = null;
        const running = liveStep();
        req();
        if (!running || ++count > 5000) return;
        const pc = Number(live.m.pc);
        if (bps.has(pc) || (until && until())) return;
        runTimer = setTimeout(tick, reduce ? 0 : 90);
      };
      tick();
    }
    function restart() { stopRun(); live = { m: new X86.Machine(img, P.init), prev: null, trail: [] }; ownScroll(() => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })); lastPc = -1; req(); }
    function fresh() { goLive(); if (live.m.halt) live = { m: new X86.Machine(img, P.init), prev: null, trail: [] }; }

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
      const rows = Math.max(6, Math.floor((memEl.clientHeight - 16) / 19) || 14);
      if (memSel < memBase) memBase = memSel & ~7;
      if (memSel >= memBase + rows * 8) memBase = (memSel & ~7) - (rows - 1) * 8;
    }

    /* ---------- hover: a word ↔ its bytes ---------- */
    secs.forEach((s) => {
      s.el.addEventListener('mouseover', (e) => {
        const w = e.target.closest('.w'); if (!w) return;
        s.words.forEach((x) => x.classList.remove('on')); w.classList.add('on');
        hover = { s, a: s.at + +w.dataset.b, l: +w.dataset.l }; req();
      });
      s.el.addEventListener('mouseleave', () => { s.words.forEach((x) => x.classList.remove('on')); hover = null; req(); });
      const d = document.createElement('pre'); d.className = 'idump';
      const block = blockByName.get(s.name);
      if (block) s.el.style.setProperty('--signal', `var(--signal-${block})`);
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

    /* ---------- (gdb) ---------- */
    const hist = []; let hi = 0, nbp = 0, nval = 0;
    const say = (t) => { gdbOut.textContent = t; gdbOut.hidden = !t; };
    const cur = () => view().s;
    function value(x) {
      x = x.trim().replace(/\(\)$/, '');
      let m;
      if ((m = x.match(/^\$(\w+)$/))) { const n = m[1] === 'pc' ? 'rip' : m[1]; if (n === 'rip' || n in X86.NUM) return regOf(cur(), n); throw new Error(`No symbol "${m[1]}" in current context.`); }
      if ((m = x.match(/^(\w+)\s*\+\s*(\S+)$/)) && fnByName(m[1])) return BigInt(fnByName(m[1]).addr) + value(m[2]);
      if (fnByName(x)) return BigInt(fnByName(x).addr);
      if (/^0x[0-9a-f]+$/i.test(x)) return BigInt(x);
      if (/^-?\d+$/.test(x)) return BigInt(x);
      throw new Error(`No symbol "${x}" in current context.`);
    }
    const where = (a) => { const s = symbolize(a); return s ? ` <${s}>` : ''; };
    const COMMANDS = {
      help: () => ['stepi [n]       step one instruction (s)', 'continue        run to a breakpoint or exit (c)', 'run             start again from _start (r)',
        'break LOC       set a breakpoint, e.g. break tdslite', 'delete [LOC]    remove breakpoints', 'jump LOC        continue at LOC',
        'call FUNC       call a function and come back', 'x/Nx ADDR       examine bytes; x/s ADDR for a string',
        'print EXPR      print a register or symbol', 'set $REG = V    change a register; set *ADDR = V patches a byte',
        'info registers  info breakpoints  backtrace  disassemble [FUNC]  list', 'click a byte in memory to edit it'].join('\n'),
      stepi: (a) => { stepi(a ? Number(value(a)) : 1); return ''; },
      continue: () => { if (live && live.m.halt) return 'The program is not being run.'; cont(); return ''; },
      run: () => { restart(); cont(); return 'Starting program: site.elf'; },
      break: (a) => {
        const at = a ? Number(value(a)) : cur().pc, i = insnAt.get(at);
        if (!i) return `Cannot set a breakpoint at 0x${hx(at, 1)}: not an instruction.`;
        toggleBp(at, true);
        return `Breakpoint ${++nbp} at 0x${hx(at, 1)}: file site.cpp, line ${i.l}.`;
      },
      delete: (a) => { if (a) toggleBp(Number(value(a)), false); else [...bps].forEach((b) => toggleBp(b, false)); return ''; },
      jump: (a) => {
        const at = Number(value(a)); fresh();
        live.m.pc = BigInt(at); lastPc = -1; cont();
        return `Continuing at 0x${hx(at, 1)}.`;
      },
      call: (a) => {
        const at = Number(value(a)); fresh();
        const m = live.m, ret = m.pc, sp = m.r[4];
        m.push(ret); m.pc = BigInt(at); lastPc = -1;
        cont(() => live.m.pc === ret && live.m.r[4] === sp);
        return '';
      },
      x: (a, fmt) => {
        const at = Number(value(a));
        if (fmt.endsWith('s')) return `0x${hx(at, 1)}:\t${JSON.stringify(cstr(at))}`;
        const n = parseInt(fmt.replace(/\D/g, '') || '8', 10), out = [];
        for (let i = 0; i < n; i += 8) {
          const row = [];
          for (let j = i; j < Math.min(n, i + 8); j++) { const b = img.get(at + j); row.push(b === undefined ? '??' : '0x' + hx(b, 2)); }
          out.push(`0x${hx(at + i, 1)}${where(at + i)}:\t${row.join('\t')}`);
        }
        return out.join('\n');
      },
      print: (a) => { const v = value(a); return `$${++nval} = ${a.trim().startsWith('$') ? '0x' + v.toString(16) : `0x${v.toString(16)}${where(Number(v))}`}`; },
      set: (a) => {
        let m;
        if ((m = a.match(/^\$(\w+)\s*=\s*(.+)$/))) {
          const n = m[1] === 'pc' ? 'rip' : m[1]; goLive();
          const v = BigInt.asUintN(64, value(m[2]));
          if (n === 'rip') live.m.pc = v; else if (n in X86.NUM) live.m.r[X86.NUM[n]] = v; else return `No symbol "${m[1]}" in current context.`;
          lastPc = -1; req(); return '';
        }
        if ((m = a.match(/^\*\s*(.+?)\s*=\s*(.+)$/))) {
          const at = Number(value(m[1]));
          return poke(at, Number(value(m[2]))) ? '' : `Cannot access memory at address 0x${hx(at, 1)}`;
        }
        return 'Usage: set $REG = VALUE, or set *ADDR = BYTE';
      },
      info: (a) => {
        if (/^r/.test(a)) {
          const s = cur(), want = a.split(/\s+/).slice(1).map((x) => x.replace('$', ''));
          return [...DISPLAY, 'rip'].filter((n) => !want.length || want.includes(n))
            .map((n) => `${n.padEnd(8)}0x${hx(regOf(s, n), 16)}`).join('\n') + (want.length ? '' : `\neflags  [ ${flagsText(s.fl)} ]`);
        }
        if (/^b/.test(a)) return bps.size ? [...bps].map((b, i) => `${i + 1}  breakpoint  0x${hx(b, 16)} in ${fnAt(b)?.name} at site.cpp:${insnAt.get(b)?.l}`).join('\n') : 'No breakpoints or watchpoints.';
        return 'info registers | info breakpoints';
      },
      backtrace: () => {
        const s = cur(), out = [`#0  0x${hx(s.pc, 16)} in ${fnAt(s.pc)?.name ?? '??'} ()`];
        s.st.forEach(([, v]) => { const n = Number(v), f = fnAt(n); if (f && n !== f.addr) out.push(`#${out.length}  0x${hx(n, 16)} in ${f.name} ()`); });
        return out.join('\n');
      },
      disassemble: (a) => {
        const f = a ? fnAt(Number(value(a))) : fnAt(cur().pc);
        if (!f) return 'No function contains the specified address.';
        const pc = cur().pc;
        return [`Dump of assembler code for function ${f.name}:`,
          ...P.insns.filter((i) => i.f === f.name && i.t !== 'int3').map((i) => `${i.a === pc ? '=> ' : '   '}0x${hx(i.a, 16)} <+${i.a - f.addr}>:\t${i.t}`),
          'End of assembler dump.'].join('\n');
      },
      list: () => {
        const ln = insnAt.get(cur().pc)?.l || 30;
        return P.source.slice(Math.max(0, ln - 5), ln + 4).map((t, i) => `${Math.max(1, ln - 4) + i}\t${t}`).join('\n');
      },
      quit: () => { gdbIn.blur(); return 'A debugging session is active.\nQuit anyway? (y or n) [answered Y; input not from terminal]'; },
    };
    const ALIAS = { s: 'stepi', si: 'stepi', step: 'stepi', n: 'stepi', ni: 'stepi', next: 'stepi', c: 'continue', cont: 'continue',
      r: 'run', start: 'run', starti: 'run', b: 'break', br: 'break', d: 'delete', j: 'jump', p: 'print', i: 'info',
      bt: 'backtrace', where: 'backtrace', disas: 'disassemble', l: 'list', q: 'quit', h: 'help' };
    function exec(line) {
      const m = line.trim().match(/^([a-z]+)(\/\w+)?\s*(.*)$/i);
      if (!m) return '';
      const name = ALIAS[m[1]] || m[1], fn = COMMANDS[name];
      if (!fn) return `Undefined command: "${m[1]}".  Try "help".`;
      try { return fn(m[3], m[2] || ''); } catch (e) { return e.message; }
    }
    gdbIn.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const line = gdbIn.value.trim() || hist[hist.length - 1] || '';
        if (gdbIn.value.trim()) hist.push(line);
        hi = hist.length; gdbIn.value = '';
        say(exec(line));
      } else if (e.key === 'ArrowUp') { if (hi > 0) gdbIn.value = hist[--hi]; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); gdbIn.value = hist[hi] || ''; e.preventDefault(); }
      else if (e.key === 'Escape') { gdbIn.blur(); say(''); }
    });

    /* ---------- keys ---------- */
    const navKeys = [...document.querySelectorAll('.keys a[href]:not([data-dbg])')];
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || root.classList.contains('booting')) return;
      if (e.target === memEl && memSel !== null && memKey(e)) { e.preventDefault(); return; }
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) release(true);
      if (!e.target.closest?.('.keys, .trace')) return;
      if ((e.key === ':' || e.key === '/') && gdbIn.offsetWidth) { e.preventDefault(); gdbIn.focus(); return; }
      if (e.key === 's') stepi();
      else if (e.key === 'c') cont();
      else if (e.key === 'r') restart();
      else if (toolbar.contains(e.target) && /^[1-9]$/.test(e.key) && navKeys[+e.key - 1]) navKeys[+e.key - 1].click();
    });
    document.querySelectorAll('[data-dbg]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); ({ step: () => stepi(), cont: () => cont(), restart })[b.dataset.dbg]();
    }));

    document.querySelectorAll('[data-trace]').forEach((panel) => {
      panel.hidden = false;
      panel.addEventListener('toggle', () => {
        geo = null;
        if (panel.open) {
          if (activeTrace && activeTrace !== panel) activeTrace.open = false;
          writeTrace?.paragraph.classList.remove('write-output');
          writeTrace = null;
          activeTrace = panel;
          stopRun();
          const entry = fnByName(panel.dataset.trace);
          let index = T.findIndex((state) => state.pc === entry.addr);
          if (panel.hasAttribute('data-write')) {
            const section = secs.find((s) => s.name === entry.name);
            index = section.write;
            if (index >= 0) {
              const paragraph = section.el.querySelector('p[data-out]:not(.note,.tag,.range)');
              const words = paragraph.querySelectorAll('.w');
              const first = +words[0].dataset.b, last = words[words.length - 1].dataset;
              writeTrace = { section, paragraph, start: section.at + first, length: +last.b + +last.l - first };
              panel.querySelector('.buffer-preview').classList.add(blockByName.get(section.name));
            }
          }
          if (index >= 0) live = { m: machineAt(index), prev: null, trail: [] };
          else {
            panel.querySelector('.instruction').textContent = 'Function unavailable in this execution.';
            panel.querySelector('button').disabled = true;
            activeTrace = null;
          }
        } else if (activeTrace === panel) {
          writeTrace?.paragraph.classList.remove('write-output');
          writeTrace = null;
          activeTrace = null;
          release();
        }
        req();
      });
    });
    draw();
  }
})();

(() => {
  /* ---------- load sequence, then the screen settles into stdout ---------- */
  const root = document.documentElement;
  if (!root.classList.contains('booting')) return;
  const box = document.getElementById('c64'), scr = box.querySelector('.scr');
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
  const render = (cur = true) => { out.textContent = lines.join('\n'); if (cur) { const c = document.createElement('span'); c.className = 'cur'; out.append(c); } };
  const print = (t = '') => { lines.push(t); render(); };
  async function type(t, ms) { lines.push(''); for (const ch of t) { if (done) break; lines[lines.length - 1] += ch; render(); await sleep(ms); } lines[lines.length - 1] = t; render(); }

  function finish() {
    if (done) return;
    done = true; raster = false; wake && wake(); bars(); render(false);
    removeEventListener('keydown', skip);
    if (!location.hash) scrollTo(0, 0);

    // the screen shrinks onto the stdout column while the debugger fades in around it
    const a = scr.getBoundingClientRect();
    const m = document.getElementById('main').getBoundingClientRect();
    const top = Math.max(m.top, parseFloat(getComputedStyle(root).getPropertyValue('--topH')) || 34);
    const b = { left: m.left, top, width: m.width, height: Math.min(m.bottom, innerHeight) - top };
    Object.assign(scr.style, { inset: 'auto', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    void scr.offsetWidth;
    const ease = 'cubic-bezier(.65,0,.35,1)';
    out.style.transition = 'opacity .26s ease'; out.style.opacity = '0';
    cv.style.transition = 'opacity .7s ease'; cv.style.opacity = '0';
    box.querySelector('.hint').style.opacity = '0';
    scr.style.transition = ['left', 'top', 'width', 'height', 'background-color'].map((p) => `${p} .85s ${ease}`).join(',');
    Object.assign(scr.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', backgroundColor: '#0b0b0c' });
    root.classList.add('revealing'); root.classList.remove('booting');
    setTimeout(() => { scr.style.transition = 'opacity .4s ease'; scr.style.opacity = '0'; box.style.pointerEvents = 'none'; }, 850);
    setTimeout(() => { box.hidden = true; root.classList.remove('revealing'); }, 1300);
  }
  function skip(e) { if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return; finish(); }
  addEventListener('keydown', skip);
  box.addEventListener('pointerdown', skip);
  addEventListener('resize', () => { if (!done) { size(); bars(); } });

  (async () => {
    box.hidden = false; size(); bars();
    print('    **** BASIC V1 ****');
    print('');
    print(' 64K RAM SYSTEM  65536 BYTES FREE');
    print('');
    print('READY.');
    await sleep(380);
    await type('LOAD "MUSTAFAGILOR.COM",8,1', 26);
    await sleep(160);
    print('');
    print('SEARCHING FOR MUSTAFAGILOR.COM');
    await sleep(420);
    print('LOADING');
    raster = true; bars();
    await sleep(950);
    raster = false; bars();
    print('READY.');
    await sleep(220);
    await type('RUN', 70);
    await sleep(300);
    finish();
  })();
})();
