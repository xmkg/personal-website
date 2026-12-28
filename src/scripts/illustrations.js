(() => {
  // These are explanatory models, independent of the running executable.
  function choices(figure, render) {
    const buttons = [...figure.querySelectorAll('.choices button')];
    const select = index => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      figure.dataset.step = index;
      render(index);
    };
    buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
    select(0);
    return select;
  }

  function nettsi(figure, describe) {
    const routes = [...figure.querySelectorAll('[data-route]')];
    const motion = figure.querySelector('animateMotion');
    const dot = motion.parentElement;
    choices(figure, i => {
      figure.querySelector('[data-packet]').textContent = i === 2 ? 'pkt 2' : 'pkt 1';
      figure.querySelector('[data-http]').textContent = i ? 'HTTP ×' : 'HTTP ?';
      figure.querySelector('[data-tls]').textContent = ['TLS', 'TLS …', 'TLS ✓'][i];
      routes.forEach((route, j) => route.classList.toggle('selected', i === j));
      routes[i].parentElement.append(routes[i]);
      if (motion.beginElement && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        motion.setAttribute('path', routes[i].getAttribute('d'));
        motion.beginElement();
      }
      describe([
        'The dispatcher predicts HTTP, so the HTTP classifier sees packet 1 first.',
        'HTTP rules itself out. TLS needs more bytes, so the dispatcher saves a pointer to the TLS classifier for this flow.',
        'Packet 2 goes straight to the TLS classifier. It can now confirm TLS without running the SSH classifier.'
      ][i]);
    });
    motion.addEventListener('beginEvent', () => dot.classList.add('moving'));
    motion.addEventListener('endEvent', () => dot.classList.remove('moving'));
  }

  function netas(figure, describe) {
    const slider = figure.querySelector('input');
    const svg = figure.querySelector('svg');
    const attr = (key, values) => {
      const element = svg.querySelector('[data-' + key + ']');
      for (const [name, value] of Object.entries(values)) element.setAttribute(name, value);
    };
    // Each 4 KiB page spans 50 SVG units. Split only the physical view at the seam.
    const band = (x, y, width) => width ? 'M' + x + ' 55h' + width + 'L' + (y + width) + ' 102h-' + width + 'Z' : '';
    function draw() {
      const offset = slider.valueAsNumber;
      const mapped = Math.min(4, 32 - offset);
      const physical = offset % 16;
      const first = Math.min(mapped, 16 - physical);
      const wrap = mapped - first;
      const x = offset * 12.5, y = 100 + physical * 12.5;
      attr('virtual', { x, width: mapped * 12.5 });
      attr('overrun', { width: (4 - mapped) * 12.5 });
      attr('first', { d: band(x, y, first * 12.5) });
      attr('second', { d: band(200, 100, wrap * 12.5) });
      attr('physical', { x: y, width: first * 12.5 });
      attr('wrap', { width: wrap * 12.5 });
      attr('read', { transform: 'translate(' + x + ' 0)' });
      attr('alias', { transform: 'translate(' + y + ' 0)', visibility: mapped ? 'visible' : 'hidden' });
      svg.querySelector('[data-read]').classList.toggle('invalid', !mapped);
      svg.querySelector('[data-offset]').textContent = mapped
        ? 'physical offset · ' + physical + ' KiB' : 'no physical mapping';
      figure.querySelector('output').textContent = offset + ' KiB';
      slider.setAttribute('aria-valuetext', offset + ' KiB');
      if (!mapped) describe('The read starts just past the second mapping. All 4 KiB fall outside the buffer.');
      else if (mapped < 4) describe('The read extends ' + (4 - mapped) + ' KiB past the end of the second mapping.');
      else if (wrap) describe('One read takes ' + first + ' KiB from the end of page D and ' + wrap + ' KiB from the start of page A.');
      else if (offset >= 16) describe('Offsets ' + offset + ' KiB and ' + physical + ' KiB point to the same 4 KiB of physical memory.');
      else describe('All 4 KiB fit in the first mapping. Try an offset of 14 KiB to read across the boundary.');
    }
    slider.addEventListener('input', draw);
    function drag(e) {
      const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      slider.value = Math.round(point.x / 12.5);
      draw();
    }
    svg.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      svg.setPointerCapture(e.pointerId);
      drag(e);
    });
    for (const type of ['pointermove', 'pointerup']) {
      svg.addEventListener(type, e => { if (svg.hasPointerCapture(e.pointerId)) drag(e); });
    }
    draw();
  }

  function tdslite(figure, describe) {
    const find = selector => figure.querySelector(selector);
    const run = find('[data-run]'), memory = find('.sql-memory');
    const size = find('[data-row-size]'), buffer = find('[data-capacity]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const format = n => n.toLocaleString('en-US');
    let playing = !reduced.matches, visible = false, timer;
    let rowSize, capacity, rows, fills;

    function draw() {
      const received = fills * capacity;
      const queued = received - rows * rowSize;
      for (const [i, slot] of Array.from(memory.children).entries()) {
        slot.classList.toggle('occupied', i < queued / rowSize);
      }
      find('[data-queued]').textContent = format(queued) + ' B queued';
      find('[data-batch]').textContent = 'Fill ' + format(fills);
      find('[data-rows]').textContent = format(rows);
      find('[data-received]').textContent = format(received);
    }

    function reset() {
      rowSize = Number(size.value);
      capacity = Number(buffer.value);
      rows = 0;
      fills = 1;
      const count = capacity / rowSize;
      memory.replaceChildren(...Array.from({ length: count }, () => document.createElement('i')));
      find('[data-slots]').textContent = count + (count === 1 ? ' row' : ' rows');
      find('[data-ram]').textContent = format(capacity) + ' B / 2 KiB RAM';
      describe('In this simulation each block holds one row. Once on_row() has processed every row in the buffer, the next batch fills it again.');
      draw();
    }

    function advance(singleRow) {
      if (rows * rowSize === fills * capacity) {
        fills++;
        if (!singleRow) { draw(); return; }
      }
      rows++;
      draw();
    }

    function syncPlayback() {
      clearInterval(timer);
      const active = playing && visible && !document.hidden;
      if (active) timer = setInterval(() => advance(false), reduced.matches ? 500 : 210);
      figure.classList.toggle('streaming', active);
      run.textContent = playing ? 'Pause' : 'Play';
    }

    run.addEventListener('click', () => { playing = !playing; syncPlayback(); });
    find('[data-next]').addEventListener('click', () => {
      playing = false;
      syncPlayback();
      advance(true);
    });
    find('[data-reset]').addEventListener('click', reset);
    size.addEventListener('change', reset);
    buffer.addEventListener('change', reset);
    reduced.addEventListener('change', () => {
      if (reduced.matches) playing = false;
      syncPlayback();
    });
    document.addEventListener('visibilitychange', syncPlayback);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }).observe(figure);
    reset();
    syncPlayback();
  }

  const models = { nettsi, netas, tdslite };
  for (const figure of document.querySelectorAll('[data-diagram]')) {
    const status = figure.querySelector('.explain');
    models[figure.dataset.diagram](figure, text => { status.textContent = text; });
    figure.hidden = false;
  }
})();
