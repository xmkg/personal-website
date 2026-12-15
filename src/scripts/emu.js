/* A small x86-64 interpreter: enough of the ISA to run site.elf, plus the common
   integer instructions around it. Shared by the page and the build verifier, which checks
   it step by step against a gdb trace of the real binary. */
(function (g) {
  'use strict';
  const M64 = (1n << 64n) - 1n;
  // register numbers as the CPU encodes them
  const NAMES = ['rax', 'rcx', 'rdx', 'rbx', 'rsp', 'rbp', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
  const NUM = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  const CF = 1n, PF = 4n, ZF = 64n, SF = 128n, OF = 2048n, ARITH = CF | PF | ZF | SF | OF | 16n;
  const STACK_LO = 0x7ffffffde000, STACK_HI = 0x7ffffffff000;

  class Fault extends Error { constructor(sig) { super(sig); this.sig = sig; } }

  /** Load PT_LOAD segments ({addr, hex, mem}) into a byte map. */
  function image(segments) {
    const img = new Map();
    for (const s of segments) {
      for (let i = 0; i < s.mem; i++) img.set(s.addr + i, i * 2 < s.hex.length ? parseInt(s.hex.substr(i * 2, 2), 16) : 0);
    }
    return img;
  }

  const parity = (v) => { let b = Number(v & 0xffn), p = 1; while (b) { p ^= b & 1; b >>= 1; } return p; };

  class Machine {
    /** img: shared byte map (read-only to the program); init: {pc, regs:{name:hex}, fl, stack:[[addr,hex],...]} */
    constructor(img, init) {
      this.img = img;
      this.w = new Map();          // memory the program wrote (the stack)
      this.pc = BigInt(init.pc);
      this.r = NAMES.map((n) => BigInt('0x' + (init.regs[n] || '0')));
      this.fl = BigInt(init.fl);
      this.out = [];               // write(2) calls: {step, fd, addr, len}
      this.halt = null;            // {exit:code} or {sig:'SIGSEGV', pc}
      this.steps = 0;
      this.frames = [];            // saved return addresses, paired with their stack slots
      for (const [a, v] of init.stack || []) this.write64(BigInt('0x' + a), BigInt('0x' + v));
    }

    read8(a) {
      const n = Number(a & M64);
      if (this.w.has(n)) return this.w.get(n);
      if (this.img.has(n)) return this.img.get(n);
      if (n >= STACK_LO && n < STACK_HI) return 0;
      throw new Fault('SIGSEGV');
    }
    write8(a, v) {
      const n = Number(a & M64);
      if (n < STACK_LO || n >= STACK_HI) throw new Fault('SIGSEGV');   // text and rodata are read-only
      this.w.set(n, Number(v & 0xffn));
    }
    read64(a) { let v = 0n; for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(this.read8(a + BigInt(i))); return v; }
    write64(a, v) { for (let i = 0; i < 8; i++) this.write8(a + BigInt(i), v >> BigInt(8 * i)); }
    push(v) { this.r[4] = (this.r[4] - 8n) & M64; this.write64(this.r[4], v); }
    pop() { const v = this.read64(this.r[4]); this.r[4] = (this.r[4] + 8n) & M64; return v; }
    call(ret) {
      this.push(ret);
      this.frames.push({ sp: this.r[4], pc: Number(ret) });
    }

    get(i, size) { return size === 64 ? this.r[i] : this.r[i] & 0xffffffffn; }
    set(i, v, size) { this.r[i] = size === 64 ? v & M64 : v & 0xffffffffn; }   // 32-bit writes zero-extend

    flags(res, size, cf = 0n, of = 0n, af = 0n) {
      const m = size === 64 ? M64 : 0xffffffffn;
      res &= m;
      let f = this.fl & ~ARITH;
      if (cf) f |= CF;
      if (of) f |= OF;
      if (af) f |= 16n;
      if (res === 0n) f |= ZF;
      if ((res >> BigInt(size - 1)) & 1n) f |= SF;
      if (parity(res)) f |= PF;
      this.fl = f;
      return res;
    }
    alu(op, a, b, size) {
      const m = size === 64 ? M64 : 0xffffffffn, top = BigInt(size - 1);
      a &= m; b &= m;
      switch (op) {
        case 'add': { const r = a + b; return this.flags(r, size, r > m ? 1n : 0n, (~(a ^ b) & (a ^ r)) >> top & 1n, (a ^ b ^ r) & 16n); }
        case 'sub': case 'cmp': { const r = (a - b) & m; return this.flags(r, size, a < b ? 1n : 0n, ((a ^ b) & (a ^ r)) >> top & 1n, (a ^ b ^ r) & 16n); }
        case 'and': case 'test': return this.flags(a & b, size);
        case 'or': return this.flags(a | b, size);
        case 'xor': return this.flags(a ^ b, size);
      }
    }
    cond(cc) {
      // jo jb je jbe js jp jl jle; odd codes are the negations
      const f = this.fl, c = !!(f & CF), z = !!(f & ZF), s = !!(f & SF), o = !!(f & OF), p = !!(f & PF);
      const t = [o, c, z, c || z, s, p, s !== o, z || s !== o][cc >> 1];
      return cc & 1 ? !t : t;
    }

    /** Execute one instruction. Returns false once the machine has halted. */
    step() {
      if (this.halt) return false;
      const start = this.pc;
      let p = start;
      const fetch = () => { const b = this.read8(p); p += 1n; return b; };
      const imm = (n) => { let v = 0n; for (let i = 0; i < n; i++) v |= BigInt(fetch()) << BigInt(8 * i); return v; };
      const simm = (n) => BigInt.asIntN(8 * n, imm(n));
      try {
        let b = fetch(), rex = 0;
        if (b >= 0x40 && b <= 0x4f) { rex = b; b = fetch(); }
        const size = rex & 8 ? 64 : 32, R = rex & 4 ? 8 : 0, B = rex & 1 ? 8 : 0;
        const modrm = () => {
          const m = fetch();
          if (m >> 6 !== 3) throw new Fault('SIGILL');   // memory operands are not needed by this program
          return { reg: ((m >> 3) & 7) | R, rm: (m & 7) | B };
        };
        const OPS = { 0x01: 'add', 0x03: 'add', 0x09: 'or', 0x0b: 'or', 0x21: 'and', 0x23: 'and', 0x29: 'sub', 0x2b: 'sub', 0x31: 'xor', 0x33: 'xor', 0x39: 'cmp', 0x3b: 'cmp', 0x85: 'test' };
        let next = null;

        if (b === 0x90) { /* nop */ }
        else if (b >= 0x50 && b <= 0x57) this.push(this.r[(b - 0x50) | B]);
        else if (b >= 0x58 && b <= 0x5f) { const v = this.pop(); this.r[(b - 0x58) | B] = v; }
        else if (b >= 0xb8 && b <= 0xbf) this.set((b - 0xb8) | B, size === 64 ? imm(8) : imm(4), size);
        else if (b in OPS) {
          const { reg, rm } = modrm(), op = OPS[b], toReg = (b & 2) && b !== 0x85;
          const [dst, src] = toReg ? [reg, rm] : [rm, reg];
          const r = this.alu(op, this.get(dst, size), this.get(src, size), size);
          if (op !== 'cmp' && op !== 'test') this.set(dst, r, size);
        }
        else if (b === 0x89 || b === 0x8b) { const { reg, rm } = modrm(); b === 0x89 ? this.set(rm, this.get(reg, size), size) : this.set(reg, this.get(rm, size), size); }
        else if (b === 0x83) {
          const m = fetch(); if (m >> 6 !== 3) throw new Fault('SIGILL');
          const op = ['add', 'or', null, null, 'and', 'sub', 'xor', 'cmp'][(m >> 3) & 7]; if (!op) throw new Fault('SIGILL');
          const rm = (m & 7) | B, r = this.alu(op, this.get(rm, size), simm(1), size);
          if (op !== 'cmp') this.set(rm, r, size);
        }
        else if (b === 0xe8) { const d = simm(4); this.call(p); next = (p + d) & M64; }
        else if (b === 0xe9) { const d = simm(4); next = (p + d) & M64; }
        else if (b === 0xeb) { const d = simm(1); next = (p + d) & M64; }
        else if (b >= 0x70 && b <= 0x7f) { const d = simm(1); if (this.cond(b - 0x70)) next = (p + d) & M64; }
        else if (b === 0xc3) {
          next = this.pop();
          while (this.frames.length && this.frames.at(-1).sp < this.r[4]) this.frames.pop();
        }
        else if (b === 0xcc) throw new Fault('SIGTRAP');
        else if (b === 0x0f) {
          const b2 = fetch();
          if (b2 === 0x05) { this.pc = p; this.syscall(); this.steps++; return !this.halt; }
          if (b2 >= 0x40 && b2 <= 0x4f) {
            const { reg, rm } = modrm();
            this.set(reg, this.get(this.cond(b2 - 0x40) ? rm : reg, size), size);
          } else throw new Fault('SIGILL');
        }
        else throw new Fault('SIGILL');

        this.pc = next ?? p;
        this.steps++;
        return true;
      } catch (e) {
        if (!(e instanceof Fault)) throw e;
        this.halt = { sig: e.sig, pc: Number(start) };
        this.steps++;
        return false;
      }
    }

    syscall() {
      const nr = this.r[0];
      this.r[1] = this.pc;          // rcx: return address
      this.r[11] = this.fl;         // r11: saved rflags
      if (nr === 1n) {              // write(fd, buf, count)
        const fd = Number(this.r[7]), buf = this.r[6], len = Number(this.r[2] > 65536n ? 65536n : this.r[2]);
        if (fd !== 1 && fd !== 2) { this.r[0] = BigInt.asUintN(64, -9n); return; }       // EBADF
        try { for (let i = 0; i < len; i++) this.read8(buf + BigInt(i)); }
        catch { this.r[0] = BigInt.asUintN(64, -14n); return; }                        // EFAULT
        this.out.push({ step: this.steps, fd, addr: Number(buf), len });
        this.r[0] = BigInt(len);
      } else if (nr === 60n || nr === 231n) {
        this.halt = { exit: Number(this.r[7] & 0xffn) };
      } else if (nr === 39n) {
        this.r[0] = 1n;                                                                // getpid
      } else {
        this.r[0] = BigInt.asUintN(64, -38n);                                          // ENOSYS
      }
    }

    reg(name) { return name === 'rip' ? this.pc : this.r[NUM[name]]; }
    stack(n) { const out = []; for (let i = 0; i < n; i++) { const a = this.r[4] + BigInt(8 * i); let v = 0n; try { v = this.read64(a); } catch {} out.push([a, v]); } return out; }
  }

  g.X86 = { Machine, image, NAMES, NUM, flags: { CF, PF, ZF, SF, OF } };
})(typeof window !== 'undefined' ? window : globalThis);
