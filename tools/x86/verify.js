// Run site.elf in the page's interpreter (emu.js) and compare every step with gdb's trace.
// Called by build.py as `node verify.js <emu.js> <program json with trace>`; exits non-zero on the
// first difference.
const fs = require('fs');
const path = require('path');
const [emu, prog] = process.argv.slice(2);
require(path.resolve(emu));
const { X86 } = globalThis;

const P = JSON.parse(fs.readFileSync(prog, 'utf8'));
const m = new X86.Machine(X86.image(P.segments), P.init);
const TF = 0x100n;   // gdb single-steps with the trap flag set; it leaks into rflags and r11

const fail = (msg) => { console.error(msg); process.exit(1); };
P.trace.forEach((t, i) => {
  const at = `step ${i} (pc 0x${t.pc.toString(16)})`;
  if (m.pc !== BigInt(t.pc)) fail(`${at}: pc 0x${m.pc.toString(16)}`);
  for (const { sp, pc } of m.frames) {
    const slot = t.st.find(([addr]) => BigInt('0x' + addr) === sp);
    if (!slot || BigInt('0x' + slot[1]) !== BigInt(pc)) fail(`${at}: invalid return address for call stack`);
  }
  P.regs.forEach((n, j) => {
    let want = BigInt('0x' + t.r[j]), got = m.reg(n);
    if (n === 'r11') { want &= ~TF; got &= ~TF; }
    if (want !== got) fail(`${at}: ${n} 0x${got.toString(16)}, gdb has 0x${want.toString(16)}`);
  });
  if ((m.fl & ~TF) !== (BigInt(t.fl) & ~TF)) fail(`${at}: rflags 0x${m.fl.toString(16)}, gdb has 0x${t.fl.toString(16)}`);
  for (const [a, v] of t.st) {
    if (m.read64(BigInt('0x' + a)) !== BigInt('0x' + v)) fail(`${at}: stack at 0x${a} differs`);
  }
  m.step();
});
if (!m.halt || m.halt.exit !== P.exit) fail(`ended with ${JSON.stringify(m.halt)}, gdb saw exit ${P.exit}`);
let offset = 0;
for (const { addr, len } of P.stdout) {
  for (let done = 0; done < len;) {
    const w = m.out[offset++];
    if (!w || w.fd !== 1 || w.addr !== addr + done || w.len !== Math.min(32, len - done))
      fail(`invalid stdout chunk at 0x${(addr + done).toString(16)}`);
    done += w.len;
  }
}
if (offset !== m.out.length || m.frames.length) fail('unexpected writes or unreturned calls');
console.log(`interpreter matches gdb: ${P.trace.length} steps, ${m.out.length} writes, exit ${m.halt.exit}`);
