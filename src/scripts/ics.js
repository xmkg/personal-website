(() => {
  const trace = document.querySelector('.ics-trace');
  if (!trace) return;
  const rows = [...trace.querySelectorAll('tbody tr')];
  const prev = trace.querySelector('[data-prev]');
  const next = trace.querySelector('[data-next]');
  const descriptions = [
    'The first writer creates an empty file.',
    'The first write fills all 637 bytes.',
    'A different process reads the entire file.',
    'The rewrite stops at offset 632. The last five bytes survive.',
    'Another 632-byte write. The last five bytes are still there.',
    'A reader opens the file and reads the first two bytes.',
    'It reads another 635 bytes, including all five leftover bytes.',
    'A full 637-byte write covers the old tail. The trace doesn’t show its contents.',
  ];
  let position = 3;
  function show(index) {
    position = index;
    rows.forEach((row, i) => row.toggleAttribute('data-current', i === index));
    prev.disabled = index === 0;
    next.disabled = index === rows.length - 1;
    trace.querySelector('.ics-steps span').textContent = 'Event ' + (index + 1) + ' / ' + rows.length;
    const tail = trace.querySelector('.ics-bytes');
    const stale = index >= 3 && index <= 6;
    tail.toggleAttribute('data-stale', stale);
    tail.textContent = index === 0 ? 'Empty file' : stale
      ? '0–631   new table  │  632–636   old tail'
      : '0–636   637 bytes written';
    trace.querySelector('output').textContent = descriptions[index];
  }
  prev.onclick = () => show(position - 1);
  next.onclick = () => show(position + 1);
  trace.querySelector('.ics-controls').hidden = false;
  show(position);

  const replay = document.querySelector('.ics-replay');
  const digits = replay.querySelector('[type=range]');
  const truncate = replay.querySelector('[type=checkbox]');
  const address = '172.20.21.142';
  const record = address + ' upg-clone.mshome.net';
  const messages = [
    'The entire stale mapping survives.',
    'One digit gone. The address still parses.',
    'Two digits gone. There’s the address that answered my ping.',
    'The line starts with a dot. Windows ignored this one.',
  ];
  function update() {
    const count = digits.valueAsNumber;
    replay.querySelector('label output').textContent = String(count);
    const removed = document.createElement('del');
    removed.textContent = address.slice(0, count);
    replay.querySelector('code').replaceChildren(removed, address.slice(count));
    replay.querySelector('[data-length]').textContent = (629 + count) + ' bytes';
    replay.querySelector('[data-tail]').textContent = truncate.checked ? 'Nothing' : record.slice(count);
    replay.querySelector(':scope > output').textContent = truncate.checked
      ? 'The file ends after the fourth record.' : messages[count];
  }
  replay.querySelector('.ics-controls').hidden = false;
  replay.oninput = update;
  update();
})();
