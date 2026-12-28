(() => {
  const trace = document.querySelector('.ics-trace');
  if (!trace) return;
  const rows = [...trace.querySelectorAll('tbody tr')];
  const prev = trace.querySelector('[data-prev]');
  const next = trace.querySelector('[data-next]');
  const descriptions = [
    'The first writer creates an empty file.',
    'PID 4396 writes the original 637 bytes.',
    'PID 4780 reads all 637 bytes.',
    'PID 4780 replaces bytes 0–631. The last five bytes remain in the file.',
    'PID 4780 repeats the write, leaving the same five bytes untouched.',
    'PID 2756 reads the first two bytes.',
    'PID 2756 reads another 635 bytes, including the five left over from the first write.',
    'PID 4780 replaces all 637 bytes. The trace doesn’t show what it wrote.',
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
    'The old fifth record is still intact.',
    'The first digit is gone. What’s left is still a valid IPv4 address.',
    'The new table covers the leading 17. What’s left is the address that answered my ping.',
    'The line starts with a dot. Windows ignored it.',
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
