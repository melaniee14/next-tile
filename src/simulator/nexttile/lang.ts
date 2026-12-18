// @ts-nocheck
/*
 * TileScript language: compiler, script runner and LED effects.
 *
 * Copied unchanged from Nicolas's reference studio (nexttile_studio.html,
 * the `Lang` module). It is a line-for-line mirror of the control tile
 * firmware, so keep it in sync with that file rather than editing it here.
 * Typed wrappers live in ../tilescript.ts.
 */
const Lang = (() => {
  const COLORS = {
    red: [255, 0, 0], green: [0, 255, 0], blue: [0, 0, 255], yellow: [255, 200, 0], orange: [255, 100, 0],
    purple: [150, 0, 255], pink: [255, 60, 150], cyan: [0, 255, 255], magenta: [255, 0, 255],
    white: [255, 255, 255], warm: [255, 160, 60], lime: [120, 255, 0], teal: [0, 180, 130],
    gold: [255, 170, 0], off: [0, 0, 0], black: [0, 0, 0],
  };
  const ACT_NAMES = ["OFF", "SOLID", "BLINK", "BREATHE", "WAVE", "CHASE", "SPARKLE", "FADE",
                     "RAINBOW", "SUNSET", "PIXEL", "FLASH", "DIM", "IDENT"];
  const A = {}; ACT_NAMES.forEach((n, i) => { A[n] = i; });
  const OP = { LED: 0, WAIT: 1, TOUCH: 2, REPEAT: 3, FOREVER: 4, END: 5, STOP: 6, SHOW: 7, SENSOR: 8 };
  const RS = { IDLE: 0, ARMED: 1, RUN: 2, TOUCH: 3, DONE: 4, SENSOR: 5 };
  const MAX_LINES = 96, LINE_LEN = 72, MAX_DEPTH = 8;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const isUint = s => /^[0-9]+$/.test(s);
  const atoi = s => { const m = /^\s*[-+]?\d+/.exec(s || ""); return m ? parseInt(m[0], 10) : 0; };
  const newAct = () => ({ kind: 0, r: 0, g: 0, b: 0, rnd: false, ms: 0, idx: 0, count: 0, pct: 0 });

  // 500 | 500ms | 2s | 1.5s  -> ms, or null
  function parseMsTok(s) {
    const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(.*)$/.exec(s);
    if (!m) return null;
    const v = Math.fround(parseFloat(m[1]));
    if (v < 0) return null;
    if (m[2] === "" || m[2] === "ms") return Math.min(Math.trunc(v), 4294967295);
    if (m[2] === "s" || m[2] === "sec") return Math.min(Math.trunc(Math.fround(Math.fround(v * 1000) + 0.5)), 4294967295);
    return null;
  }
  function parseColorTok(t, st, a) {
    const n = t.length, k = st.k;
    if (k >= n) return false;
    const s = t[k];
    if (s === "random") { a.rnd = true; st.k = k + 1; return true; }
    if (isUint(s) && k + 2 < n && isUint(t[k + 1]) && isUint(t[k + 2])) {
      a.r = clamp(atoi(s), 0, 255); a.g = clamp(atoi(t[k + 1]), 0, 255); a.b = clamp(atoi(t[k + 2]), 0, 255);
      st.k = k + 3; return true;
    }
    const h = s[0] === "#" ? s.slice(1) : s;
    if (h.length === 6 && /^[0-9a-fA-F]{6}$/.test(h) && (s[0] === "#" || !isUint(h))) {
      const v = parseInt(h, 16); a.r = v >> 16; a.g = (v >> 8) & 255; a.b = v & 255; st.k = k + 1; return true;
    }
    if (Object.prototype.hasOwnProperty.call(COLORS, s)) { [a.r, a.g, a.b] = COLORS[s]; st.k = k + 1; return true; }
    return false;
  }
  const cut = s => s.slice(0, 79);
  // t = tokens after "led" (lower case). -> {ok, tgt, a} | {ok:false, err}
  function compileLed(t) {
    const n = t.length, a = newAct();
    const fail = e => ({ ok: false, err: cut(e) });
    if (n < 2) return fail("usage: led <id|all> <color|effect>");
    let tgt;
    if (t[0] === "all" || t[0] === "*") tgt = 0;
    else if (isUint(t[0]) && atoi(t[0]) >= 1 && atoi(t[0]) < 250) tgt = atoi(t[0]);
    else return fail(`'${t[0]}' is not a tile number or 'all'`);
    const sub = t[1], st = { k: 2 };
    const optMs = def => {
      a.ms = def;
      if (st.k < n) {
        const ms = parseMsTok(t[st.k]);
        if (ms === null) return `'${t[st.k]}' is not a time`;
        a.ms = clamp(ms, 20, 60000); st.k++;
      }
      return null;
    };
    const optColor = () => {
      const k = st.k;
      if (k < n && !(isUint(t[k]) && !(k + 2 < n && isUint(t[k + 1]) && isUint(t[k + 2])))) {
        if (parseColorTok(t, st, a)) return;
        st.k = k;
      }
      a.r = a.g = a.b = 255;
    };
    let e;
    if (sub === "off") a.kind = A.OFF;
    else if (sub === "dim" || sub === "brightness") {
      if (st.k >= n || !isUint(t[st.k])) return fail("dim needs 0-100");
      a.kind = A.DIM; a.pct = clamp(atoi(t[st.k]), 0, 100); st.k++;
    } else if (sub === "blink" || sub === "fade") {
      a.kind = sub === "blink" ? A.BLINK : A.FADE;
      if (!parseColorTok(t, st, a)) return fail(`${sub} needs a colour`);
      if ((e = optMs(a.kind === A.BLINK ? 500 : 1000))) return fail(e);
    } else if (sub === "breathe" || sub === "wave" || sub === "chase" || sub === "sparkle") {
      a.kind = { breathe: A.BREATHE, wave: A.WAVE, chase: A.CHASE, sparkle: A.SPARKLE }[sub];
      optColor();
      if ((e = optMs({ breathe: 2000, wave: 1500, chase: 1000, sparkle: 150 }[sub]))) return fail(e);
    } else if (sub === "rainbow" || sub === "sunset") {
      a.kind = sub === "rainbow" ? A.RAINBOW : A.SUNSET;
      if ((e = optMs(a.kind === A.RAINBOW ? 3000 : 4000))) return fail(e);
      if (a.ms < 100) a.ms = 100;
    } else if (sub === "pixel") {
      if (st.k >= n || !isUint(t[st.k])) return fail("pixel needs an index");
      a.kind = A.PIXEL; a.idx = atoi(t[st.k]) & 255; st.k++;
      if (!parseColorTok(t, st, a)) return fail("pixel needs a colour");
    } else if (sub === "flash") {
      a.kind = A.FLASH;
      if (!parseColorTok(t, st, a)) return fail("flash needs a colour");
      a.count = 3;
      if (st.k < n) { if (!isUint(t[st.k])) return fail("flash count must be a number"); a.count = clamp(atoi(t[st.k]), 1, 50); st.k++; }
    } else if (sub === "identify" || sub === "ident") a.kind = A.IDENT;
    else {
      st.k = (sub === "color" || sub === "colour" || sub === "solid") ? 2 : 1;
      a.kind = A.SOLID;
      if (!parseColorTok(t, st, a)) return fail(`unknown colour or effect '${t[st.k < n ? st.k : n - 1]}'`);
    }
    if (st.k < n) return fail(`unexpected '${t[st.k]}'`);
    return { ok: true, tgt, a };
  }
  function actToCsv(a) {
    const col = a.rnd ? "?,?,?" : `${a.r},${a.g},${a.b}`;
    switch (a.kind) {
      case A.SOLID: return "SOLID," + col;
      case A.BLINK: case A.BREATHE: case A.WAVE: case A.CHASE: case A.SPARKLE: case A.FADE:
        return `${ACT_NAMES[a.kind]},${col},${a.ms}`;
      case A.RAINBOW: case A.SUNSET: return `${ACT_NAMES[a.kind]},${a.ms}`;
      case A.PIXEL: return `PIXEL,${a.idx},${col}`;
      case A.FLASH: return `FLASH,${col},${a.count}`;
      case A.DIM: return `DIM,${a.pct}`;
      default: return ACT_NAMES[a.kind];
    }
  }
  function tokenize(s) { return s.split(/[ \t]+/).filter(x => x.length).slice(0, 16); }

  // One source line -> {out:[machine lines]} | {err}
  function compileSourceLine(src) {
    let line = src.slice(0, 199);
    const cm = line.indexOf("//"); if (cm >= 0) line = line.slice(0, cm);
    const p = line.replace(/^[ \t]+/, "");
    if (p[0] === "#" || p.length === 0) return { out: [] };
    const orig = p;
    const t = tokenize(p.replace(/[A-Z]/g, c => c.toLowerCase()));
    if (!t.length) return { out: [] };
    const n = t.length;
    if (t[0] === "led") {
      const r = compileLed(t.slice(1));
      if (!r.ok) return { err: r.err };
      return { out: [`L,${r.tgt},${actToCsv(r.a)}`] };
    }
    if (t[0] === "wait" && n > 1 && (t[1] === "until" || t[1] === "sensor")) {
      // Editor/sandbox extension (not in the hub firmware yet): wait until sensor <tile> < <cm>
      const k = t[1] === "until" ? 2 : 1;
      const m = /^(<=|>=|<|>)\s*(\d+(?:\.\d+)?)\s*(?:cm)?$/.exec(t.slice(k + 2).join(" "));
      if (t[k] !== "sensor" || !isUint(t[k + 1] || "") || !m) return { err: "use: wait until sensor <tile> < <cm>  (or > <cm>)" };
      const id = atoi(t[k + 1]);
      if (id < 1 || id > 249) return { err: `'${t[k + 1]}' is not a tile number` };
      const cm = clamp(Math.round(parseFloat(m[2])), 1, 400);
      return { out: [`Q,${id},${m[1][0] === "<" ? 0 : 1},${cm}`] };
    }
    if (t[0] === "wait") {
      if (n === 2 && t[1] === "touch") return { out: ["T"] };
      const ms = n === 2 ? parseMsTok(t[1]) : null;
      if (ms === null) return { err: "use: wait <ms>, wait 2s, or wait touch" };
      return { out: [`W,${ms}`] };
    }
    if (t[0] === "repeat") {
      if (n < 2 || !isUint(t[1]) || (n === 3 && t[2] !== "times") || n > 3) return { err: "use: repeat <count>" };
      return { out: [`R,${atoi(t[1])}`] };
    }
    if (t[0] === "forever" || (t[0] === "loop" && (n === 1 || (n === 2 && t[1] === "forever")))) return { out: ["F"] };
    if (t[0] === "end" && n === 1) return { out: ["E"] };
    if (t[0] === "stop" && n === 1) return { out: ["S"] };
    if (t[0] === "brightness" && n === 2 && isUint(t[1])) return { out: [`L,0,DIM,${clamp(atoi(t[1]), 0, 100)}`] };
    if (t[0] === "show" || t[0] === "say") {
      let txt = orig.slice(t[0].length);
      while (txt[0] === " ") txt = txt.slice(1);
      const clean = txt.slice(0, LINE_LEN - 4).replace(/[|*~]/g, " ");
      return { out: ["D," + clean] };
    }
    return { err: cut(`unknown command '${t[0]}'`) };
  }

  // ---- machine program (compileMachine / parseAct) ----
  function actHasColor(k) { return [A.SOLID, A.BLINK, A.BREATHE, A.WAVE, A.CHASE, A.SPARKLE, A.FADE, A.PIXEL, A.FLASH].includes(k); }
  function splitCsv(s) {
    const out = []; let start = 0;
    for (let i = 0; i < s.length && out.length < 11; i++) if (s[i] === ",") { out.push(s.slice(start, i)); start = i + 1; }
    out.push(s.slice(start));
    return out;
  }
  function parseAct(t) {
    const a = newAct(), n = t.length;
    if (n < 1) return null;
    const k = ACT_NAMES.indexOf(t[0]);
    if (k < 0) return null;
    a.kind = k;
    const ci = k === A.PIXEL ? 2 : 1;
    if (k === A.PIXEL) { if (n < 5) return null; a.idx = atoi(t[1]) & 255; }
    if (actHasColor(k)) {
      if (n < ci + 3) return null;
      if (t[ci][0] === "?") a.rnd = true;
      else { a.r = clamp(atoi(t[ci]), 0, 255); a.g = clamp(atoi(t[ci + 1]), 0, 255); a.b = clamp(atoi(t[ci + 2]), 0, 255); }
    }
    switch (k) {
      case A.BLINK: case A.BREATHE: case A.WAVE: case A.CHASE: case A.SPARKLE: case A.FADE:
        if (n < 5) return null; a.ms = clamp(atoi(t[4]), 20, 60000); break;
      case A.RAINBOW: case A.SUNSET: a.ms = n >= 2 ? clamp(atoi(t[1]), 100, 60000) : 3000; break;
      case A.FLASH: a.count = n >= 5 ? clamp(atoi(t[4]), 1, 50) : 3; break;
      case A.DIM: if (n < 2) return null; a.pct = clamp(atoi(t[1]), 0, 100); break;
      default: break;
    }
    return a;
  }
  // -> {ok, ins} | {ok:false, bad}
  function compileMachine(lines) {
    const stack = [], ins = [];
    for (let i = 0; i < lines.length; i++) {
      const t = splitCsv(lines[i].slice(0, LINE_LEN - 1)), n = t.length;
      const op = { op: 0, tgt: 0, arg: 0, match: 0, act: null, cmp: 0 };
      ins.push(op);
      switch (t[0][0]) {
        case "L": { if (n < 3) return { ok: false, bad: i }; op.op = OP.LED; op.tgt = atoi(t[1]) & 255;
          const a = parseAct(t.slice(2)); if (!a) return { ok: false, bad: i }; op.act = a; break; }
        case "W": if (n < 2) return { ok: false, bad: i }; op.op = OP.WAIT; op.arg = clamp(atoi(t[1]), 0, 3600000); break;
        case "T": op.op = OP.TOUCH; break;
        case "R": if (n < 2 || stack.length >= MAX_DEPTH) return { ok: false, bad: i }; op.op = OP.REPEAT; op.arg = clamp(atoi(t[1]), 0, 100000); stack.push(i); break;
        case "F": if (stack.length >= MAX_DEPTH) return { ok: false, bad: i }; op.op = OP.FOREVER; stack.push(i); break;
        case "E": if (!stack.length) return { ok: false, bad: i }; op.op = OP.END; op.match = stack.pop(); ins[op.match].match = i; break;
        case "S": op.op = OP.STOP; break;
        case "D": op.op = OP.SHOW; break;
        case "Q": if (n < 4) return { ok: false, bad: i }; op.op = OP.SENSOR; op.tgt = atoi(t[1]) & 255; op.cmp = atoi(t[2]) ? 1 : 0; op.arg = atoi(t[3]); break;
        default: return { ok: false, bad: i };
      }
    }
    if (stack.length) return { ok: false, bad: stack[stack.length - 1] };
    return { ok: true, ins };
  }
  function djb2(s, h) { for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) + (s.charCodeAt(i) & 255)) >>> 0; return h; }
  function programHash(lines) {
    let h = 5381;
    for (const l of lines) { h = djb2(l, h); h = (Math.imul(h, 33) + 10) >>> 0; }
    return (h ^ lines.length) >>> 0;
  }

  // Whole script -> {ok, lines, srcMap(1-based), prog} | {ok:false, line, err}
  function compileScript(text) {
    const src = text.split("\n"), lines = [], srcMap = [];
    for (let i = 0; i < src.length; i++) {
      const r = compileSourceLine(src[i].replace(/\r/g, ""));
      if (r.err) return { ok: false, line: i + 1, err: r.err };
      for (const m of r.out) {
        if (lines.length >= MAX_LINES) return { ok: false, line: i + 1, err: `script too long (max ${MAX_LINES} steps)` };
        lines.push(m.slice(0, LINE_LEN - 1)); srcMap.push(i + 1);
      }
    }
    const mc = compileMachine(lines);
    if (!mc.ok) {
      const L = lines[mc.bad];
      return { ok: false, line: lines.length ? srcMap[mc.bad] : 1,
        err: L[0] === "E" ? "'end' without a matching repeat/forever"
          : (L[0] === "R" || L[0] === "F") ? "missing 'end' for this loop (or loops nested deeper than 8)" : "bad step" };
    }
    return { ok: true, lines, srcMap, usesSensor: lines.some(l => l[0] === "Q"),
      prog: { lines, ins: mc.ins, count: lines.length, hash: programHash(lines) } };
  }

  // ---- deterministic random colour (same as the tiles) ----
  function mix32(x) {
    x >>>= 0;
    x ^= x >>> 16; x = Math.imul(x, 0x85EBCA6B) >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35) >>> 0;
    x ^= x >>> 16; return x >>> 0;
  }
  function hueToRgb(h) {
    h %= 360;
    const region = Math.floor(h / 60), rem = Math.floor(((h % 60) * 255) / 60) & 255, q = 255 - rem, t = rem;
    switch (region) {
      case 0: return [255, t, 0];
      case 1: return [q, 255, 0];
      case 2: return [0, 255, t];
      case 3: return [0, q, 255];
      case 4: return [t, 0, 255];
      default: return [255, 0, q];
    }
  }
  function randomColor(seed, tileId, step) {
    const x = mix32((seed ^ Math.imul(tileId & 255, 0x9E3779B1) ^ Math.imul(step >>> 0, 0x85EBCA6B)) >>> 0);
    return hueToRgb(x % 360);
  }

  // ---- runner (runnerArm / runnerGo / runnerTick) ----
  function newRunner() { return { prog: null, state: RS.IDLE, pc: 0, vt: 0, seed: 0, step: 0, touchIdx: 0, goCount: 0, goTime: 0, sinceWait: 0, stack: [] }; }
  function runnerArm(r, prog, startAt, seed) {
    Object.assign(r, { prog, state: RS.ARMED, pc: 0, vt: startAt, seed: seed >>> 0, step: 0, touchIdx: 0, goCount: 0, goTime: 0, sinceWait: 0, stack: [] });
  }
  function runnerGo(r, n, t) { if (n > r.goCount) { r.goCount = n; r.goTime = t; } }
  function runnerTick(r, now, onLed, onInstr, onShow, onSensor) {
    if (r.state === RS.ARMED) { if (now < r.vt) return; r.state = RS.RUN; }
    for (let budget = 0; budget < 64; budget++) {
      if (r.state === RS.SENSOR) {                 // sandbox: wait until the sensor condition holds
        const q = r.prog.ins[r.qpc];
        if (!onSensor || !onSensor(q.tgt, q.cmp, q.arg)) return;
        if (now > r.vt) r.vt = now;
        r.state = RS.RUN;
      }
      if (r.state === RS.TOUCH) {
        if (r.goCount < r.touchIdx) return;
        if (r.goTime > r.vt) r.vt = r.goTime;
        r.state = RS.RUN;
      }
      if (r.state !== RS.RUN) return;
      if (now < r.vt) return;
      if (r.pc >= r.prog.count) { r.state = RS.DONE; return; }
      const ins = r.prog.ins[r.pc];
      if (onInstr) onInstr(r.pc);
      switch (ins.op) {
        case OP.LED: if (onLed) onLed(ins.tgt, ins.act, r.step, r.seed); r.step++; r.pc++; r.sinceWait++; break;
        case OP.WAIT: r.vt += ins.arg; r.pc++; r.sinceWait = 0; break;
        case OP.TOUCH: r.touchIdx++; r.state = RS.TOUCH; r.pc++; r.sinceWait = 0; break;
        case OP.REPEAT:
          if (ins.arg === 0) { r.pc = ins.match + 1; break; }
          r.stack.push({ start: r.pc, left: ins.arg }); r.pc++; break;
        case OP.FOREVER: r.stack.push({ start: r.pc, left: -1 }); r.pc++; break;
        case OP.END: {
          if (!r.stack.length) { r.pc++; break; }
          const top = r.stack[r.stack.length - 1];
          if (top.left < 0 || --top.left > 0) {
            r.pc = top.start + 1;
            if (r.sinceWait > 32) { r.vt += 20; r.sinceWait = 0; }
          } else { r.stack.pop(); r.pc++; }
          break;
        }
        case OP.STOP: r.state = RS.DONE; return;
        case OP.SHOW: if (onShow) onShow(r.pc); r.pc++; break;
        case OP.SENSOR: r.qpc = r.pc; r.state = RS.SENSOR; r.pc++; r.sinceWait = 0; break;
      }
    }
  }

  // ---- LED tile effects (applyAct / renderFrame), one state per tile ----
  const SUNSET = [[255, 90, 0], [255, 25, 10], [170, 0, 70], [50, 0, 130], [255, 140, 30]];
  function newLedState(np, salt) {
    const s = { np: np || 10, seedSalt: salt >>> 0, spark: new Float32Array(np || 10), lastSparkSlot: 0, lastNow: 0 };
    ledReset(s, 0); return s;
  }
  function ledReset(s, now) {
    Object.assign(s, { mode: A.OFF, r: 0, g: 0, b: 0, ms: 1000, t0: now, fr: 0, fg: 0, fb: 0,
      dim: 100, flCount: 0, flR: 0, flG: 0, flB: 0, flT0: 0, ident: false, identT0: 0 });
    s.px = Array.from({ length: s.np }, () => [0, 0, 0]);
  }
  function applyAct(s, a, now) {
    const same = s.r === a.r && s.g === a.g && s.b === a.b;
    switch (a.kind) {
      case A.OFF: s.mode = A.OFF; s.flCount = 0; break;
      case A.SOLID: s.mode = A.SOLID; s.r = a.r; s.g = a.g; s.b = a.b; break;
      case A.FADE: {
        if (s.mode === A.FADE && same && s.ms === a.ms) break;
        const hasBase = s.mode === A.SOLID || s.mode === A.FADE;
        s.fr = hasBase ? s.r : 0; s.fg = hasBase ? s.g : 0; s.fb = hasBase ? s.b : 0;
        s.mode = A.FADE; s.r = a.r; s.g = a.g; s.b = a.b; s.ms = a.ms; s.t0 = now; break;
      }
      case A.BLINK: case A.BREATHE: case A.WAVE: case A.CHASE: case A.SPARKLE:
        if (s.mode === a.kind && same && s.ms === a.ms) break;
        s.mode = a.kind; s.r = a.r; s.g = a.g; s.b = a.b; s.ms = a.ms; s.t0 = now; break;
      case A.RAINBOW: case A.SUNSET:
        if (s.mode === a.kind && s.ms === a.ms) break;
        s.mode = a.kind; s.ms = a.ms; s.t0 = now; break;
      case A.PIXEL:
        if (s.mode !== A.PIXEL) {
          const solid = s.mode === A.SOLID;
          for (let i = 0; i < s.np; i++) s.px[i] = solid ? [s.r, s.g, s.b] : [0, 0, 0];
          s.mode = A.PIXEL;
        }
        if (a.idx < s.np) s.px[a.idx] = [a.r, a.g, a.b];
        break;
      case A.FLASH: s.flR = a.r; s.flG = a.g; s.flB = a.b; s.flCount = a.count; s.flT0 = now; break;
      case A.DIM: s.dim = a.pct; break;
      case A.IDENT: s.ident = true; s.identT0 = now; break;
    }
  }
  const scale8 = (v, k) => clamp(Math.trunc(v * k + 0.5), 0, 255);
  // -> array of [r,g,b] before the brightness (dim) setting
  function renderFrame(s, now) {
    const N = s.np, out = new Array(N);
    const t = Math.max(0, now - s.t0), ph = s.ms ? (t % s.ms) / s.ms : 0;
    for (let i = 0; i < N; i++) {
      let r = 0, g = 0, b = 0, k;
      switch (s.mode) {
        case A.SOLID: r = s.r; g = s.g; b = s.b; break;
        case A.BLINK: if ((Math.floor(t / s.ms) & 1) === 0) { r = s.r; g = s.g; b = s.b; } break;
        case A.BREATHE: k = (1 - Math.cos(2 * Math.PI * ph)) * 0.5; r = scale8(s.r, k); g = scale8(s.g, k); b = scale8(s.b, k); break;
        case A.WAVE: k = 0.15 + 0.85 * (1 + Math.sin(2 * Math.PI * (ph - i / N))) * 0.5; r = scale8(s.r, k); g = scale8(s.g, k); b = scale8(s.b, k); break;
        case A.CHASE: { let d = ph * N - i; while (d < 0) d += N; k = d < 1 ? 1 : Math.max(0, 1 - (d - 1) / 3); r = scale8(s.r, k); g = scale8(s.g, k); b = scale8(s.b, k); break; }
        case A.RAINBOW: [r, g, b] = hueToRgb(Math.trunc(ph * 360 + (360 * i) / N) % 360); break;
        case A.SUNSET: {
          const p = ((ph + 0.3 * i / N) % 1) * 5, a = Math.trunc(p) % 5, c = (a + 1) % 5, f = p - Math.trunc(p);
          r = Math.trunc(SUNSET[a][0] + (SUNSET[c][0] - SUNSET[a][0]) * f);
          g = Math.trunc(SUNSET[a][1] + (SUNSET[c][1] - SUNSET[a][1]) * f);
          b = Math.trunc(SUNSET[a][2] + (SUNSET[c][2] - SUNSET[a][2]) * f); break;
        }
        case A.SPARKLE: k = 0.12 + 0.88 * s.spark[i]; r = scale8(s.r, k); g = scale8(s.g, k); b = scale8(s.b, k); break;
        case A.FADE: k = s.ms ? Math.min(1, t / s.ms) : 1;
          r = Math.trunc(s.fr + (s.r - s.fr) * k); g = Math.trunc(s.fg + (s.g - s.fg) * k); b = Math.trunc(s.fb + (s.b - s.fb) * k); break;
        case A.PIXEL: [r, g, b] = s.px[i]; break;
        default: break;
      }
      out[i] = [r, g, b];
    }
    if (s.mode === A.SPARKLE) {
      const dt = (now - s.lastNow) / 300; s.lastNow = now;
      for (let i = 0; i < N; i++) s.spark[i] = Math.max(0, s.spark[i] - dt);
      const slot = Math.floor(t / (s.ms || 100));
      if (slot !== s.lastSparkSlot) { s.lastSparkSlot = slot; s.spark[mix32((slot ^ s.seedSalt) >>> 0) % N] = 1; }
    } else s.lastNow = now;
    if (s.flCount) {
      const k2 = Math.floor((now - s.flT0) / 150);
      if (k2 >= 0 && k2 < s.flCount * 2) { const on = (k2 & 1) === 0; for (let i = 0; i < N; i++) out[i] = on ? [s.flR, s.flG, s.flB] : [0, 0, 0]; }
    }
    if (s.ident && now - s.identT0 < 1200) {
      const on = Math.floor((now - s.identT0) / 200) % 2 === 0;
      for (let i = 0; i < N; i++) out[i] = on ? [255, 255, 255] : [0, 0, 0];
    }
    return out;
  }
  // "SOLID,255,0,0" (an @LED event from the hub) -> act
  function parseCsvAct(csv) { return parseAct(splitCsv(String(csv))); }

  return { COLORS, ACT_NAMES, A, OP, RS, MAX_LINES, clamp, parseMsTok, compileLed, compileSourceLine, compileScript,
    compileMachine, actToCsv, parseCsvAct, mix32, hueToRgb, randomColor, newRunner, runnerArm, runnerGo, runnerTick,
    newLedState, ledReset, applyAct, renderFrame, tokenize };
})();
export default Lang;
