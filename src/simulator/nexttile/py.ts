// @ts-nocheck
/*
 * Python mode: turns a Python subset into TileScript (the tiles don't run
 * Python). Copied from Nicolas's reference studio (nexttile_studio.html, the
 * `Py` module). The only change: `Blocks.parse` is replaced by this
 * project's TileScript parser, which builds steps with kind/params/children.
 */
import Lang from './lang';
import { parseTileScriptForPy } from '../blocks';
const Py = (() => {
  class PyErr extends Error { constructor(msg, line) { super(msg); this.pyLine = line; } }
  const fail = (msg, line) => { throw new PyErr(msg, line); };

  // ------------------------------------------------------------------ tokenizer
  const OPS = ["**=", "//=", ">>=", "<<=", "**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "->", ":=", "<<", ">>",
    "+", "-", "*", "/", "%", "(", ")", "[", "]", "{", "}", ",", ":", ".", ";", "=", "<", ">", "@", "&", "|", "^", "~"];
  function tokenize(src, baseLine = 1) {
    const toks = [], indents = [0], N = src.length;
    let i = 0, line = baseLine, depth = 0, atStart = true;
    const push = (t, v, extra) => toks.push(Object.assign({ t, v, line }, extra));
    for (;;) {
      if (atStart && depth === 0) {
        let col = 0, j = i;
        while (j < N && (src[j] === " " || src[j] === "\t" || src[j] === "\f")) { col = src[j] === "\t" ? (Math.floor(col / 4) + 1) * 4 : col + 1; j++; }
        if (j >= N) { i = j; break; }
        if (src[j] === "\n" || src[j] === "\r" || src[j] === "#") {        // blank or comment-only line
          while (j < N && src[j] !== "\n") j++;
          i = j; if (i < N) { i++; line++; }
          continue;
        }
        i = j; atStart = false;
        const top = indents[indents.length - 1];
        if (col > top) { indents.push(col); push("indent", col); }
        else if (col < top) {
          while (col < indents[indents.length - 1]) { indents.pop(); push("dedent", col); }
          if (col !== indents[indents.length - 1]) fail("This line's indentation doesn't line up with any block above it", line);
        }
      }
      if (i >= N) break;
      const c = src[i];
      if (c === "\n") { if (depth === 0) { push("nl"); atStart = true; } i++; line++; continue; }
      if (c === " " || c === "\t" || c === "\r" || c === "\f") { i++; continue; }
      if (c === "#") { while (i < N && src[i] !== "\n") i++; continue; }
      if (c === "\\" && (src[i + 1] === "\n" || (src[i + 1] === "\r" && src[i + 2] === "\n"))) { i += src[i + 1] === "\r" ? 3 : 2; line++; continue; }
      if (/[A-Za-z_]/.test(c)) {
        let j = i; while (j < N && /[A-Za-z0-9_]/.test(src[j])) j++;
        const word = src.slice(i, j);
        if ((src[j] === '"' || src[j] === "'") && /^(f|r|fr|rf|u|b)$/i.test(word)) { i = readString(word.toLowerCase(), j); continue; }
        push("name", word); i = j; continue;
      }
      if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(src[i + 1] || ""))) {
        const m = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/.exec(src.slice(i));
        const txt = m[0].replace(/_/g, "");
        let v, f = false;
        if (/^0[xX]/.test(txt)) v = parseInt(txt.slice(2), 16);
        else if (/^0[bB]/.test(txt)) v = parseInt(txt.slice(2), 2);
        else if (/^0[oO]/.test(txt)) v = parseInt(txt.slice(2), 8);
        else { v = Number(txt); f = /[.eE]/.test(txt); }
        const after = src[i + m[0].length] || "";
        if (/[A-Za-z_]/.test(after)) fail(`'${src.slice(i, i + m[0].length)}${after}…' isn't a number. Times are plain numbers of seconds, like wait(2)`, line);
        push("num", v, { f }); i += m[0].length; continue;
      }
      if (c === '"' || c === "'") { i = readString("", i); continue; }
      let op = null;
      for (const o of OPS) if (src.startsWith(o, i)) { op = o; break; }
      if (!op) fail(`Unexpected character '${c}'`, line);
      if ("([{".includes(op)) depth++;
      else if (")]}".includes(op)) depth = Math.max(0, depth - 1);
      push("op", op); i += op.length;
    }
    if (toks.length && toks[toks.length - 1].t !== "nl") push("nl");
    while (indents.length > 1) { indents.pop(); push("dedent", 0); }
    push("eof");
    return toks;

    function readString(prefix, j) {
      const q = src[j], triple = src.startsWith(q + q + q, j), raw = prefix.includes("r"), fmt = prefix.includes("f");
      const startLine = line;
      let k = j + (triple ? 3 : 1), out = "";
      for (;;) {
        if (k >= N) fail("This text is missing its closing quote", startLine);
        const ch = src[k];
        if (triple ? src.startsWith(q + q + q, k) : ch === q) { k += triple ? 3 : 1; break; }
        if (ch === "\n") { if (!triple) fail("This text is missing its closing quote", startLine); line++; out += ch; k++; continue; }
        if (ch === "\\" && k + 1 < N) {
          const e = src[k + 1];
          if (raw) { out += ch + e; k += 2; continue; }
          const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', "0": "\0", a: "\x07", b: "\b", f: "\f", v: "\v" };
          if (e === "\n") { line++; k += 2; continue; }
          if (map[e] !== undefined) { out += map[e]; k += 2; continue; }
          if (e === "x" && /^[0-9a-fA-F]{2}$/.test(src.substr(k + 2, 2))) { out += String.fromCharCode(parseInt(src.substr(k + 2, 2), 16)); k += 4; continue; }
          if (e === "u" && /^[0-9a-fA-F]{4}$/.test(src.substr(k + 2, 4))) { out += String.fromCharCode(parseInt(src.substr(k + 2, 4), 16)); k += 6; continue; }
          out += ch; k++; continue;
        }
        out += ch; k++;
      }
      if (fmt) push("str", out, { parts: fstrParts(out, startLine) });
      else push("str", out);
      return k;
    }
  }
  // f"Tile {t}: {d:.1f}" -> ["Tile ", {src:"t"}, ": ", {src:"d", spec:".1f"}]
  function fstrParts(s, line) {
    const parts = []; let lit = "", i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === "{" && s[i + 1] === "{") { lit += "{"; i += 2; continue; }
      if (c === "}" && s[i + 1] === "}") { lit += "}"; i += 2; continue; }
      if (c === "}") fail("A '}' in this f-string has no matching '{'", line);
      if (c !== "{") { lit += c; i++; continue; }
      let j = i + 1, d = 0, q = null;
      for (; j < s.length; j++) {
        const ch = s[j];
        if (q) { if (ch === q) q = null; continue; }
        if (ch === "'" || ch === '"') q = ch;
        else if ("([{".includes(ch)) d++;
        else if (")]}".includes(ch)) { if (ch === "}" && d === 0) break; d--; }
      }
      if (j >= s.length) fail("This f-string has a '{' without a matching '}'", line);
      let inner = s.slice(i + 1, j), spec = null, conv = null;
      const cm = /^(.*?)(?:!([rs]))?(?::([^:]*))?$/s.exec(inner);
      if (cm) { inner = cm[1]; conv = cm[2] || null; spec = cm[3] == null ? null : cm[3]; }
      if (!inner.trim()) fail("Empty {} in an f-string", line);
      if (lit) parts.push(lit);
      lit = "";
      parts.push({ src: inner, spec, conv });
      i = j + 1;
    }
    if (lit) parts.push(lit);
    return parts;
  }

  // ------------------------------------------------------------------ parser
  function parse(src) {
    const toks = tokenize(src);
    let p = 0;
    const peek = (o = 0) => toks[Math.min(p + o, toks.length - 1)];
    const next = () => toks[p++];
    const isOp = (v, o = 0) => peek(o).t === "op" && peek(o).v === v;
    const isName = (v, o = 0) => peek(o).t === "name" && peek(o).v === v;
    const describe = t => t.t === "nl" ? "the end of the line" : t.t === "eof" ? "the end of the script" : t.t === "indent" ? "an indent"
      : t.t === "dedent" ? "the end of a block" : t.t === "str" ? "some text" : `'${t.v}'`;
    const expectOp = (v, msg) => { if (!isOp(v)) fail(msg || `Expected '${v}' but found ${describe(peek())}`, peek().line); return next(); };
    const UNSUPPORTED = { class: "Classes", try: "try/except", with: "'with' blocks", lambda: "lambda", async: "async code", await: "async code",
      yield: "generators", raise: "raise", assert: "assert", del: "del", nonlocal: "nonlocal", match: null };

    function file() { const body = []; while (peek().t !== "eof") body.push(...statement()); return body; }
    function block(what) {
      expectOp(":", `Add a ':' at the end of the ${what} line`);
      if (peek().t === "nl") {
        next();
        if (peek().t !== "indent") fail(`The ${what} needs at least one indented line under it (use 'pass' for nothing)`, peek().line);
        next();
        const body = [];
        while (peek().t !== "dedent" && peek().t !== "eof") body.push(...statement());
        if (peek().t === "dedent") next();
        return body;
      }
      return simpleLine();
    }
    function statement() {
      const t = peek();
      if (t.t === "indent") fail("This line is indented more than the line above it", t.line);
      if (t.t === "name") {
        if (t.v === "if") return [ifStmt()];
        if (t.v === "for") return [forStmt()];
        if (t.v === "while") return [whileStmt()];
        if (t.v === "def") return [defStmt()];
        if (t.v === "elif" || t.v === "else") fail(`'${t.v}' has no matching 'if' above it`, t.line);
        if (UNSUPPORTED[t.v]) fail(`${UNSUPPORTED[t.v]} aren't supported in NextTile Python`, t.line);
      }
      return simpleLine();
    }
    function ifStmt() {
      const line = next().line, tests = [{ c: test(), body: block("if") }];
      let orelse = null;
      while (isName("elif")) { next(); tests.push({ c: test(), body: block("elif") }); }
      if (isName("else")) { next(); orelse = block("else"); }
      return { k: "if", tests, orelse, line };
    }
    function forStmt() {
      const line = next().line;
      const target = targetList();
      if (!isName("in")) fail("A for loop looks like: for i in range(5):", peek().line);
      next();
      const iter = testList();
      const body = block("for");
      if (isName("else")) fail("for ... else isn't supported", peek().line);
      return { k: "for", target, iter, body, line };
    }
    function whileStmt() {
      const line = next().line, c = test(), body = block("while");
      if (isName("else")) fail("while ... else isn't supported", peek().line);
      return { k: "while", c, body, line };
    }
    function defStmt() {
      const line = next().line;
      if (peek().t !== "name") fail("def needs a function name, like: def blink_twice(tile):", line);
      const name = next().v;
      expectOp("(", `Put brackets after the function name: def ${name}():`);
      const params = [];
      while (!isOp(")")) {
        if (peek().t !== "name") fail("Function inputs must be plain names", peek().line);
        const pn = next().v; let def = null;
        if (isOp(":")) { next(); test(); }                                  // type hint: ignored
        if (isOp("=")) { next(); def = test(); }
        params.push({ name: pn, def });
        if (!isOp(",")) break;
        next();
      }
      expectOp(")");
      if (isOp("->")) { next(); test(); }
      return { k: "def", name, params, body: block("def"), line };
    }
    function simpleLine() {
      const out = [small()];
      while (isOp(";")) { next(); if (peek().t === "nl") break; out.push(small()); }
      if (peek().t !== "nl") fail(`Unexpected ${describe(peek())}`, peek().line);
      next();
      return out;
    }
    function small() {
      const t = peek(), line = t.line;
      if (t.t === "name") {
        switch (t.v) {
          case "pass": next(); return { k: "pass", line };
          case "break": next(); return { k: "break", line };
          case "continue": next(); return { k: "continue", line };
          case "return": next(); return { k: "return", e: (peek().t === "nl" || isOp(";")) ? null : testList(), line };
          case "global": {
            next(); const names = [];
            do { if (peek().t !== "name") fail("global needs variable names", line); names.push(next().v); } while (isOp(",") && next());
            return { k: "global", names, line };
          }
          case "import": {
            next(); const mods = [];
            do { mods.push(dotted()); if (isName("as")) { next(); mods[mods.length - 1].as = next().v; } } while (isOp(",") && next());
            return { k: "import", mods, line };
          }
          case "from": {
            next(); const mod = dotted().name;
            if (!isName("import")) fail("Write it as: from nexttile import *", line);
            next();
            const names = [];
            if (isOp("*")) { next(); names.push("*"); }
            else {
              const paren = isOp("(") && next();
              do { if (peek().t !== "name") break; const n = next().v; let as = n; if (isName("as")) { next(); as = next().v; } names.push([n, as]); } while (isOp(",") && next());
              if (paren) expectOp(")");
            }
            return { k: "from", mod, names, line };
          }
        }
        if (UNSUPPORTED[t.v]) fail(`${UNSUPPORTED[t.v]} aren't supported in NextTile Python`, line);
      }
      const e = testList();
      if (isOp("=")) {
        const targets = [e]; let value;
        while (isOp("=")) { next(); value = testList(); targets.push(value); }
        targets.pop();
        for (const tg of targets) checkTarget(tg);
        return { k: "assign", targets, value, line };
      }
      if (peek().t === "op" && ["+=", "-=", "*=", "/=", "//=", "%=", "**="].includes(peek().v)) {
        const op = next().v.slice(0, -1);
        checkTarget(e);
        return { k: "aug", target: e, op, value: testList(), line };
      }
      if (isOp(":")) fail("Type hints on variables aren't supported; just write  name = value", line);
      return { k: "expr", e, line };
    }
    function dotted() { let name = next().v; while (isOp(".")) { next(); name += "." + next().v; } return { name }; }
    function checkTarget(e) {
      if (e.k === "name" || e.k === "idx") return;
      if (e.k === "tuple" || e.k === "list") { e.items.forEach(checkTarget); return; }
      fail("You can only assign to a variable name", e.line);
    }
    function targetList() {
      const line = peek().line, items = [primaryTarget()];
      while (isOp(",")) { next(); if (isName("in")) break; items.push(primaryTarget()); }
      return items.length === 1 ? items[0] : { k: "tuple", items, line };
    }
    function primaryTarget() {
      if (isOp("(")) { next(); const t = targetList(); expectOp(")"); return t; }
      if (peek().t !== "name") fail("A loop variable must be a name, like: for i in range(5):", peek().line);
      const t = next(); return { k: "name", id: t.v, line: t.line };
    }
    function testList() {
      const line = peek().line, first = test();
      if (!isOp(",")) return first;
      const items = [first];
      while (isOp(",")) { next(); if (peek().t === "nl" || isOp("=") || isOp(")") || isOp(";")) break; items.push(test()); }
      return { k: "tuple", items, line };
    }
    function test() {
      if (isName("lambda")) fail("lambda isn't supported; use def instead", peek().line);
      const e = orTest();
      if (isName("if")) {
        const line = next().line, c = orTest();
        if (!isName("else")) fail("A one-line if needs an else:  a if condition else b", line);
        next();
        return { k: "ifexp", c, a: e, b: test(), line };
      }
      return e;
    }
    function orTest() { let e = andTest(); while (isName("or")) { const line = next().line; e = { k: "bool", op: "or", a: e, b: andTest(), line }; } return e; }
    function andTest() { let e = notTest(); while (isName("and")) { const line = next().line; e = { k: "bool", op: "and", a: e, b: notTest(), line }; } return e; }
    function notTest() { if (isName("not")) { const line = next().line; return { k: "not", a: notTest(), line }; } return comparison(); }
    function comparison() {
      const first = expr(), ops = [], items = [first];
      for (;;) {
        let op = null;
        if (peek().t === "op" && ["<", ">", "==", ">=", "<=", "!="].includes(peek().v)) op = next().v;
        else if (isName("in")) { next(); op = "in"; }
        else if (isName("not") && isName("in", 1)) { next(); next(); op = "not in"; }
        else if (isName("is")) { next(); op = "is"; if (isName("not")) { next(); op = "is not"; } }
        if (!op) break;
        ops.push(op); items.push(expr());
      }
      return ops.length ? { k: "cmp", ops, items, line: first.line } : first;
    }
    function binLevel(sub, opsList) {
      return () => {
        let e = sub();
        while (peek().t === "op" && opsList.includes(peek().v)) { const t = next(); e = { k: "bin", op: t.v, a: e, b: sub(), line: t.line }; }
        return e;
      };
    }
    const factor = () => {
      if (peek().t === "op" && ["-", "+", "~"].includes(peek().v)) { const t = next(); return { k: "un", op: t.v, a: factor(), line: t.line }; }
      return power();
    };
    const term = binLevel(factor, ["*", "/", "//", "%", "@"]);
    const arith = binLevel(term, ["+", "-"]);
    const shift = binLevel(arith, ["<<", ">>"]);
    const band = binLevel(shift, ["&"]);
    const bxor = binLevel(band, ["^"]);
    const expr = binLevel(bxor, ["|"]);
    function power() {
      const e = atomExpr();
      if (isOp("**")) { const t = next(); return { k: "bin", op: "**", a: e, b: factor(), line: t.line }; }
      return e;
    }
    function atomExpr() {
      let e = atom();
      for (;;) {
        if (isOp("(")) {
          const line = next().line, args = [], kw = [];
          while (!isOp(")")) {
            if (isOp("*") || isOp("**")) fail("*args and **kwargs aren't supported", peek().line);
            if (peek().t === "name" && isOp("=", 1)) { const n = next().v; next(); kw.push([n, test()]); }
            else { if (kw.length) fail("Put plain values before named ones, like blink(1, \"red\", every=0.5)", peek().line); args.push(test()); }
            if (!isOp(",")) break;
            next();
          }
          expectOp(")", `Missing ')' to close the brackets opened on line ${line}`);
          e = { k: "call", fn: e, args, kw, line };
        } else if (isOp("[")) {
          const line = next().line;
          let lo = null, hi = null, st = null, isSlice = false;
          if (!isOp(":")) lo = test();
          if (isOp(":")) { isSlice = true; next(); if (!isOp("]") && !isOp(":")) hi = test(); if (isOp(":")) { next(); if (!isOp("]")) st = test(); } }
          expectOp("]");
          e = isSlice ? { k: "slice", a: e, lo, hi, st, line } : { k: "idx", a: e, i: lo, line };
        } else if (isOp(".")) {
          next(); const t = next();
          if (t.t !== "name") fail("Expected a name after '.'", t.line);
          e = { k: "attr", a: e, name: t.v, line: t.line };
        } else return e;
      }
    }
    function atom() {
      const t = peek();
      if (t.t === "num") { next(); return { k: "num", v: t.v, f: t.f, line: t.line }; }
      if (t.t === "str") {
        const parts = []; let plain = true; const line = t.line;
        while (peek().t === "str") { const s = next(); if (s.parts) { plain = false; parts.push(...s.parts); } else parts.push(s.v); }
        if (plain) return { k: "str", v: parts.join(""), line };
        return { k: "fstr", parts: parts.map(x => typeof x === "string" ? x : { e: parseSub(x.src, line), spec: x.spec, conv: x.conv }), line };
      }
      if (t.t === "name") {
        next();
        if (t.v === "True" || t.v === "False") return { k: "const", v: t.v === "True", line: t.line };
        if (t.v === "None") return { k: "const", v: null, line: t.line };
        if (UNSUPPORTED[t.v]) fail(`${UNSUPPORTED[t.v]} aren't supported in NextTile Python`, t.line);
        return { k: "name", id: t.v, line: t.line };
      }
      if (isOp("(")) {
        const line = next().line;
        if (isOp(")")) { next(); return { k: "tuple", items: [], line }; }
        const e = test();
        if (isName("for")) fail("Generator expressions aren't supported; use a for loop", line);
        if (isOp(",")) {
          const items = [e];
          while (isOp(",")) { next(); if (isOp(")")) break; items.push(test()); }
          expectOp(")"); return { k: "tuple", items, line };
        }
        expectOp(")", `Missing ')' to close the bracket opened on line ${line}`);
        return e;
      }
      if (isOp("[")) {
        const line = next().line, items = [];
        while (!isOp("]")) {
          items.push(test());
          if (isName("for")) fail("List comprehensions aren't supported yet; build the list with a for loop and append()", line);
          if (!isOp(",")) break;
          next();
        }
        expectOp("]", `Missing ']' to close the list opened on line ${line}`);
        return { k: "list", items, line };
      }
      if (isOp("{")) fail("Dictionaries and sets aren't supported yet; use a list", t.line);
      fail(`Unexpected ${describe(t)}`, t.line);
    }
    function parseSub(srcText, line) {           // expression inside an f-string
      const sub = tokenize("(" + srcText + ")", line);
      const saveT = toks.slice(), saveP = p;
      toks.length = 0; toks.push(...sub); p = 0;
      try { const e = test(); if (peek().t !== "nl" && peek().t !== "eof") fail("Couldn't read the expression in this f-string", line); return e; }
      finally { toks.length = 0; toks.push(...saveT); p = saveP; }
    }
    return file();
  }

  // ------------------------------------------------------------------ values
  class PFloat { constructor(v) { this.v = v; } }
  class PTuple { constructor(a) { this.a = a; } }
  class PRange { constructor(a, b, c) { this.a = a; this.b = b; this.c = c; } get len() { return Math.max(0, Math.ceil((this.b - this.a) / this.c)); } }
  class PFunc { constructor(name, params, body, scope) { Object.assign(this, { name, params, body, scope }); } }
  class PBuiltin { constructor(name, fn) { this.name = name; this.fn = fn; } }
  class PModule { constructor(name, attrs) { this.name = name; this.attrs = attrs; } }
  class PBound { constructor(obj, name) { this.obj = obj; this.name = name; } }
  class PSensor { constructor(id) { this.id = id; } }
  class PCond { constructor(id, cmp, cm) { this.id = id; this.cmp = cmp; this.cm = cm; } }
  const BRK = { brk: true }, CONT = { cont: true };

  const isNum = v => typeof v === "number" || typeof v === "boolean" || v instanceof PFloat;
  const isInt = v => typeof v === "number" || typeof v === "boolean";
  const nv = v => v instanceof PFloat ? v.v : +v;
  const mkNum = (v, f) => f ? new PFloat(v) : v;
  const seq = v => Array.isArray(v) ? v : v instanceof PTuple ? v.a : null;

  function typeName(v) {
    if (v === null || v === undefined) return "None";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number") return "int";
    if (v instanceof PFloat) return "float";
    if (typeof v === "string") return "str";
    if (Array.isArray(v)) return "list";
    if (v instanceof PTuple) return "tuple";
    if (v instanceof PRange) return "range";
    if (v instanceof PFunc || v instanceof PBuiltin || v instanceof PBound) return "function";
    if (v instanceof PModule) return "module";
    if (v instanceof PSensor) return "sensor reading";
    if (v instanceof PCond) return "sensor condition";
    return "value";
  }
  function floatStr(x) {
    if (x !== x) return "nan";
    if (!isFinite(x)) return x > 0 ? "inf" : "-inf";
    if (Number.isInteger(x) && Math.abs(x) < 1e16) return x.toFixed(1);
    return String(x).replace(/e\+?/, m => m === "e+" ? "e+" : "e");
  }
  function repr(v) {
    if (typeof v === "string") return "'" + v.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\n/g, "\\n") + "'";
    return str(v, true);
  }
  function str(v, inner) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "number") return String(v);
    if (v instanceof PFloat) return floatStr(v.v);
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return "[" + v.map(repr).join(", ") + "]";
    if (v instanceof PTuple) return "(" + v.a.map(repr).join(", ") + (v.a.length === 1 ? "," : "") + ")";
    if (v instanceof PRange) return `range(${v.a}, ${v.b}${v.c !== 1 ? ", " + v.c : ""})`;
    if (v instanceof PFunc) return `<function ${v.name}>`;
    if (v instanceof PBuiltin) return `<built-in function ${v.name}>`;
    if (v instanceof PSensor || v instanceof PCond) fail("distance() can only be used inside wait_until(...) for now", null);
    return String(v);
  }
  function truth(v, line) {
    if (v instanceof PCond || v instanceof PSensor)
      fail("The tiles can't make decisions while the script runs yet, so 'if' and 'while' only work with values known before it starts. " +
        "To react to the sensor, use wait_until(distance(…) < …).", line);
    if (v === null || v === undefined || v === false || v === 0 || v === "") return false;
    if (v instanceof PFloat) return v.v !== 0;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof PTuple) return v.a.length > 0;
    if (v instanceof PRange) return v.len > 0;
    return true;
  }
  function eq(a, b) {
    if (isNum(a) && isNum(b)) return nv(a) === nv(b);
    const sa = seq(a), sb = seq(b);
    if (sa && sb) return (Array.isArray(a) === Array.isArray(b)) && sa.length === sb.length && sa.every((x, i) => eq(x, sb[i]));
    return a === b;
  }
  function toList(v, line) {
    if (Array.isArray(v)) return v.slice();
    if (v instanceof PTuple) return v.a.slice();
    if (typeof v === "string") return [...v];
    if (v instanceof PRange) {
      if (v.len > 100000) fail("That range is too big to work out (over 100,000 steps)", line);
      const out = []; for (let x = v.a; v.c > 0 ? x < v.b : x > v.b; x += v.c) out.push(x); return out;
    }
    fail(`Can't loop over ${typeName(v) === "int" ? "a number" : "a " + typeName(v)}. Did you mean range(${isInt(v) ? str(v) : "…"})?`, line);
  }

  // ------------------------------------------------------------------ the tile API
  const COLOR_NAMES = Object.keys(Lang.COLORS);
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function closest(word, list) {
    let best = null, bd = 3;
    for (const w of list) { const d = lev(word.toLowerCase(), w.toLowerCase()); if (d < bd && d < word.length) { bd = d; best = w; } }
    return best;
  }
  function tileArg(v, line, fn, allowAll = true) {
    if (typeof v === "string" && v.trim().toLowerCase() === "all" && allowAll) return "all";
    if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 249) return String(v);
    if (v instanceof PFloat && Number.isInteger(v.v) && v.v >= 1 && v.v <= 249) return String(v.v);
    fail(`${fn}(): the tile must be a number from 1 to 249${allowAll ? " or ALL" : ""} (got ${repr(v)})`, line);
  }
  function colorArg(v, line, fn) {
    if (typeof v === "string") {
      const s = v.trim().toLowerCase();
      if (s === "random") return "random";
      if (Lang.COLORS[s]) return s === "black" ? "off" : s;
      if (/^#?[0-9a-f]{6}$/.test(s)) return "#" + s.replace("#", "");
      const near = closest(s, COLOR_NAMES.concat(["random"]));
      fail(`${fn}(): unknown colour "${v}".` + (near ? ` Did you mean "${near}"?` : ` Try "red", "#ff8800" or (255, 136, 0).`), line);
    }
    const a = seq(v);
    if (a && a.length === 3 && a.every(isNum)) return a.map(x => Math.max(0, Math.min(255, Math.round(nv(x))))).join(" ");
    fail(`${fn}(): a colour is a name like "red", a code like "#ff8800", or three numbers (255, 136, 0) (got ${repr(v)})`, line);
  }
  function numArg(v, line, fn, name, min, max) {
    if (!isNum(v)) fail(`${fn}(): ${name} must be a number (got ${repr(v)})`, line);
    const x = nv(v);
    if (x < min || x > max) fail(`${fn}(): ${name} must be between ${min} and ${max} (got ${str(v)})`, line);
    return x;
  }
  const msArg = (v, line, fn, name, minMs, maxMs) => Math.round(numArg(v, line, fn, name, minMs / 1000, maxMs / 1000) * 1000);
  // binds call arguments to a parameter list [[name, default?, alias?], ...]
  function bind(fn, spec, args, kw, line) {
    const out = {};
    if (args.length > spec.length) fail(`${fn}() takes at most ${spec.length} value${spec.length === 1 ? "" : "s"} (got ${args.length})`, line);
    spec.forEach((p, i) => { if (i < args.length) out[p[0]] = args[i]; });
    for (const k in kw) {
      const p = spec.find(x => x[0] === k || (x[2] && x[2].includes(k)));
      if (!p) fail(`${fn}() has no setting called '${k}'` + (spec.length ? ` (it takes ${spec.map(x => x[0]).join(", ")})` : ""), line);
      if (p[0] in out) fail(`${fn}() got '${p[0]}' twice`, line);
      out[p[0]] = kw[k];
    }
    for (const p of spec) if (!(p[0] in out)) {
      if (p.length < 2 || p[1] === undefined) fail(`${fn}() needs a ${p[0]}, like ${USAGE[fn] || fn + "(…)"}`, line);
      out[p[0]] = p[1];
    }
    return out;
  }
  const USAGE = {
    led: 'led(1, "red")', off: "off(ALL)", fade: 'fade(ALL, "purple", 1)', pixel: 'pixel(1, 0, "blue")', flash: 'flash(ALL, "white", 3)',
    dim: "dim(ALL, 50)", blink: 'blink(1, "red", every=0.5)', breathe: 'breathe(ALL, "teal", every=2)', wave: 'wave(ALL, "blue", every=1.5)',
    chase: 'chase(ALL, "orange", every=1)', sparkle: 'sparkle(ALL, "white", every=0.15)', rainbow: "rainbow(ALL, every=3)",
    sunset: "sunset(ALL, every=4)", identify: "identify(1)", brightness: "brightness(60)", wait: "wait(1.5)", wait_touch: "wait_touch()",
    wait_until: "wait_until(distance(5) < 20)", distance: "distance(5)", show: 'show("Hello")', stop: "stop()",
  };
  const COL = ["colour", undefined, ["color"]];
  const effect = (name, def, minMs = 20) => (ctx, a, kw, line) => {
    const v = bind(name, [["tile"], ["colour", "white", ["color"]], ["every", def, ["seconds", "speed"]]], a, kw, line);
    ctx.emit(`led ${tileArg(v.tile, line, name)} ${name} ${colorArg(v.colour, line, name)} ${msArg(v.every, line, name, "every", minMs, 60000)}`, line);
    return null;
  };
  const API = {
    led(ctx, a, kw, line) {
      const v = bind("led", [["tile"], COL], a, kw, line);
      const c = colorArg(v.colour, line, "led");
      ctx.emit(`led ${tileArg(v.tile, line, "led")} ${c}`, line); return null;
    },
    off(ctx, a, kw, line) { const v = bind("off", [["tile", "all"]], a, kw, line); ctx.emit(`led ${tileArg(v.tile, line, "off")} off`, line); return null; },
    fade(ctx, a, kw, line) {
      const v = bind("fade", [["tile"], COL, ["seconds", 1, ["every", "time"]]], a, kw, line);
      ctx.emit(`led ${tileArg(v.tile, line, "fade")} fade ${colorArg(v.colour, line, "fade")} ${msArg(v.seconds, line, "fade", "seconds", 20, 60000)}`, line); return null;
    },
    pixel(ctx, a, kw, line) {
      const v = bind("pixel", [["tile"], ["index"], COL], a, kw, line);
      if (!isInt(v.index) || v.index < 0 || v.index > 255) fail(`pixel(): the pixel number must be a whole number from 0 (got ${repr(v.index)})`, line);
      ctx.emit(`led ${tileArg(v.tile, line, "pixel")} pixel ${+v.index} ${colorArg(v.colour, line, "pixel")}`, line); return null;
    },
    flash(ctx, a, kw, line) {
      const v = bind("flash", [["tile"], COL, ["times", 3, ["count", "n"]]], a, kw, line);
      if (!isInt(v.times)) fail("flash(): times must be a whole number", line);
      ctx.emit(`led ${tileArg(v.tile, line, "flash")} flash ${colorArg(v.colour, line, "flash")} ${Math.round(numArg(v.times, line, "flash", "times", 1, 50))}`, line); return null;
    },
    dim(ctx, a, kw, line) {
      const v = bind("dim", [["tile"], ["percent"]], a, kw, line);
      ctx.emit(`led ${tileArg(v.tile, line, "dim")} dim ${Math.round(numArg(v.percent, line, "dim", "percent", 0, 100))}`, line); return null;
    },
    blink(ctx, a, kw, line) {
      const v = bind("blink", [["tile"], COL, ["every", 0.5, ["seconds", "speed"]]], a, kw, line);
      ctx.emit(`led ${tileArg(v.tile, line, "blink")} blink ${colorArg(v.colour, line, "blink")} ${msArg(v.every, line, "blink", "every", 20, 60000)}`, line); return null;
    },
    breathe: effect("breathe", 2), wave: effect("wave", 1.5), chase: effect("chase", 1), sparkle: effect("sparkle", 0.15),
    rainbow(ctx, a, kw, line) {
      const v = bind("rainbow", [["tile", "all"], ["every", 3, ["seconds", "speed"]]], a, kw, line);
      ctx.emit(`led ${tileArg(v.tile, line, "rainbow")} rainbow ${msArg(v.every, line, "rainbow", "every", 100, 60000)}`, line); return null;
    },
    sunset(ctx, a, kw, line) {
      const v = bind("sunset", [["tile", "all"], ["every", 4, ["seconds", "speed"]]], a, kw, line);
      ctx.emit(`led ${tileArg(v.tile, line, "sunset")} sunset ${msArg(v.every, line, "sunset", "every", 100, 60000)}`, line); return null;
    },
    identify(ctx, a, kw, line) { const v = bind("identify", [["tile"]], a, kw, line); ctx.emit(`led ${tileArg(v.tile, line, "identify")} identify`, line); return null; },
    brightness(ctx, a, kw, line) {
      const v = bind("brightness", [["percent"]], a, kw, line);
      ctx.emit(`brightness ${Math.round(numArg(v.percent, line, "brightness", "percent", 0, 100))}`, line); return null;
    },
    wait(ctx, a, kw, line, name = "wait") {
      const v = bind(name, [["seconds", undefined, ["secs", "s"]]], a, kw, line);
      const ms = msArg(v.seconds, line, name, "seconds", 0, 3600000);
      ctx.emit(ms % 1000 === 0 ? `wait ${ms / 1000}s` : `wait ${ms}`, line); return null;
    },
    wait_touch(ctx, a, kw, line) { bind("wait_touch", [], a, kw, line); ctx.emit("wait touch", line); return null; },
    wait_until(ctx, a, kw, line) {
      const v = bind("wait_until", [["condition"]], a, kw, line);
      if (!(v.condition instanceof PCond)) fail("wait_until() needs a sensor check, like wait_until(distance(5) < 20)", line);
      ctx.emit(`wait until sensor ${v.condition.id} ${v.condition.cmp} ${v.condition.cm}`, line); ctx.stats.sensor = true; return null;
    },
    distance(ctx, a, kw, line) { const v = bind("distance", [["tile"]], a, kw, line); return new PSensor(tileArg(v.tile, line, "distance", false)); },
    show(ctx, a, kw, line, name = "show") {
      const extra = Object.keys(kw).filter(k => k !== "sep" && k !== "end");
      if (extra.length) fail(`${name}() has no setting called '${extra[0]}'`, line);
      if (a.some(x => x instanceof PSensor || x instanceof PCond)) fail("distance() can only be used inside wait_until(...) for now", line);
      const sep = kw.sep === undefined ? " " : str(kw.sep);
      const text = a.map(x => str(x)).join(sep).replace(/[\r\n\t]+/g, " ").replace(/\/\//g, "/ /").trim();
      ctx.emit(("show " + text).trimEnd(), line); return null;
    },
    stop(ctx, a, kw, line) { bind("stop", [], a, kw, line); ctx.emit("stop", line); return null; },
  };
  API.sleep = (ctx, a, kw, line) => API.wait(ctx, a, kw, line, "sleep");
  API.say = (ctx, a, kw, line) => API.show(ctx, a, kw, line, "say");
  API.print = (ctx, a, kw, line) => API.show(ctx, a, kw, line, "print");
  const API_NAMES = Object.keys(API);

  // ------------------------------------------------------------------ evaluator
  function compile(src) {
    const out = [], stats = { unrolled: [], vars: false, defs: false, sensor: false };
    let cur = out, steps = 0, callDepth = 0, total = 0;
    const ctx = {
      stats,
      emit(text, line) {
        if (++total > 60000) fail("This makes far more than the 96 steps the tiles can hold", line);
        cur.push({ text, line, d: 0 });
      },
    };
    const capture = fn => { const saved = cur, buf = []; cur = buf; try { return { lines: buf, r: fn() }; } finally { cur = saved; } };
    const pushLines = lines => { for (const l of lines) cur.push(l); };
    const keyOf = lines => lines.map(l => l.d + "|" + l.text).join("\n");
    function wrap(head, chunks, line) {
      cur.push({ text: head, line, d: 0 });
      for (const c of chunks) for (const l of c) cur.push({ text: l.text, line: l.line, d: l.d + 1 });
      cur.push({ text: "end", line, d: 0 });
    }
    function period(keys, maxP) {
      for (let q = 1; q <= Math.min(maxP, keys.length); q++) {
        if (keys.length % q && keys.length < 2 * q) continue;
        let ok = true;
        for (let i = q; i < keys.length && ok; i++) if (keys[i] !== keys[i % q]) ok = false;
        if (ok) return q;
      }
      return 0;
    }
    // finite list of loop passes -> repeat N ... end (plus leftovers) or written out
    function emitPasses(chunks, line) {
      const keys = chunks.map(keyOf), n = chunks.length;
      if (!n || keys.every(k => k === "")) return;
      const p = n >= 2 ? period(keys, Math.min(24, Math.floor(n / 2))) : 0;
      if (p) {
        wrap(`repeat ${Math.floor(n / p)}`, chunks.slice(0, p), line);
        for (let i = 0; i < n % p; i++) pushLines(chunks[i]);
        if (p > 1) stats.unrolled.push(line);
      } else {
        for (const c of chunks) pushLines(c);
        if (n > 1) stats.unrolled.push(line);
      }
    }
    function emitForever(prefix, cycle, line) {
      // tidy: X A | B A  ->  X | A B   (same sequence, shorter prefix)
      while (prefix.length && keyOf(prefix[prefix.length - 1]) === keyOf(cycle[cycle.length - 1])) cycle = [prefix.pop()].concat(cycle.slice(0, -1));
      const keys = cycle.map(keyOf);
      const p = period(keys, keys.length) || keys.length;
      if (keys.length % p === 0) cycle = cycle.slice(0, p);
      emitPasses(prefix, line);
      wrap("forever", cycle, line);
      if (cycle.length > 1) stats.unrolled.push(line);
    }

    // scopes
    const globalScope = { vars: new Map(), parent: null, globals: new Set(), fn: null };
    const BUILTINS = new Map();
    const builtin = (name, fn) => BUILTINS.set(name, new PBuiltin(name, fn));
    for (const n of API_NAMES) builtin(n, (a, kw, line) => API[n](ctx, a, kw, line));
    for (const c of COLOR_NAMES) BUILTINS.set(c.toUpperCase(), c === "black" ? "off" : c);
    BUILTINS.set("ALL", "all"); BUILTINS.set("RANDOM", "random");
    const timeMod = new PModule("time", { sleep: BUILTINS.get("sleep") });
    const tileMod = new PModule("nexttile", Object.fromEntries([...BUILTINS]));
    const randomMod = new PModule("random", null);

    builtin("range", (a, kw, line) => {
      if (Object.keys(kw).length) fail("range() doesn't take named settings", line);
      if (!a.length || a.length > 3) fail("range() takes 1 to 3 whole numbers", line);
      if (!a.every(isInt)) fail(`range() needs whole numbers (got ${a.map(repr).join(", ")}). Use int() to round`, line);
      const [x, y, z] = a.length === 1 ? [0, +a[0], 1] : [+a[0], +a[1], a.length === 3 ? +a[2] : 1];
      if (z === 0) fail("range() step can't be 0", line);
      return new PRange(x, y, z);
    });
    builtin("len", (a, kw, line) => {
      const v = a[0];
      if (typeof v === "string") return v.length;
      if (seq(v)) return seq(v).length;
      if (v instanceof PRange) return v.len;
      fail(`len() doesn't work on ${typeName(v)}`, line);
    });
    builtin("str", a => a.length ? str(a[0]) : "");
    builtin("repr", a => repr(a[0]));
    builtin("int", (a, kw, line) => {
      const v = a[0];
      if (v === undefined) return 0;
      if (isNum(v)) return Math.trunc(nv(v));
      if (typeof v === "string" && /^\s*[-+]?\d+\s*$/.test(v)) return parseInt(v, 10);
      fail(`int() can't turn ${repr(v)} into a whole number`, line);
    });
    builtin("float", (a, kw, line) => {
      const v = a[0];
      if (v === undefined) return new PFloat(0);
      if (isNum(v)) return new PFloat(nv(v));
      if (typeof v === "string" && v.trim() && !isNaN(Number(v))) return new PFloat(Number(v));
      fail(`float() can't turn ${repr(v)} into a number`, line);
    });
    builtin("bool", a => truth(a[0]));
    builtin("abs", (a, kw, line) => { if (!isNum(a[0])) fail("abs() needs a number", line); return mkNum(Math.abs(nv(a[0])), a[0] instanceof PFloat); });
    const minmax = (name, pick) => builtin(name, (a, kw, line) => {
      const items = a.length === 1 ? toList(a[0], line) : a;
      if (!items.length) fail(`${name}() of an empty list`, line);
      return items.reduce((m, x) => (cmp2(x, m, line) === pick ? x : m));
    });
    minmax("min", -1); minmax("max", 1);
    builtin("round", (a, kw, line) => {
      if (!isNum(a[0])) fail("round() needs a number", line);
      const x = nv(a[0]), nd = a[1] === undefined || a[1] === null ? null : +a[1];
      if (nd === null) { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); }
      return new PFloat(Number(x.toFixed(Math.max(0, nd))));
    });
    builtin("sum", (a, kw, line) => toList(a[0], line).reduce((s, x) => binop("+", s, x, line), a[1] === undefined ? 0 : a[1]));
    builtin("list", (a, kw, line) => a.length ? toList(a[0], line) : []);
    builtin("tuple", (a, kw, line) => new PTuple(a.length ? toList(a[0], line) : []));
    builtin("reversed", (a, kw, line) => toList(a[0], line).reverse());
    builtin("sorted", (a, kw, line) => { const l = toList(a[0], line).sort((x, y) => cmp2(x, y, line)); if (kw.reverse && truth(kw.reverse)) l.reverse(); return l; });
    builtin("enumerate", (a, kw, line) => { const s = a[1] !== undefined ? +a[1] : kw.start !== undefined ? +kw.start : 0; return toList(a[0], line).map((x, i) => new PTuple([i + s, x])); });
    builtin("zip", (a, kw, line) => { const ls = a.map(x => toList(x, line)); const n = Math.min(...ls.map(l => l.length)); return Array.from({ length: n }, (_, i) => new PTuple(ls.map(l => l[i]))); });
    builtin("input", (a, kw, line) => fail("input() isn't available: the script is worked out before it runs on the tiles", line));

    function lookup(sc, name, line) {
      for (let s = sc; s; s = s.parent) if (s.vars.has(name)) return s.vars.get(name);
      if (BUILTINS.has(name)) return BUILTINS.get(name);
      if (name === "time" || name === "nexttile" || name === "random")
        fail(`Add  import ${name}  at the top to use ${name}`, line);
      const near = closest(name, [...BUILTINS.keys(), ...collectNames(sc)]);
      fail(`'${name}' isn't defined` + (near ? `. Did you mean '${near}'?` : ""), line);
    }
    function collectNames(sc) { const n = []; for (let s = sc; s; s = s.parent) n.push(...s.vars.keys()); return n; }
    function setVar(sc, name, v) {
      if (sc.globals.has(name)) globalScope.vars.set(name, v); else sc.vars.set(name, v);
    }
    function assignTo(t, v, sc, line) {
      if (t.k === "name") { setVar(sc, t.id, v); return; }
      if (t.k === "tuple" || t.k === "list") {
        const items = seq(v) || (v instanceof PRange || typeof v === "string" ? toList(v, line) : null);
        if (!items) fail(`Can't unpack ${typeName(v)} into ${t.items.length} names`, line);
        if (items.length !== t.items.length) fail(`Expected ${t.items.length} values to unpack but got ${items.length}`, line);
        t.items.forEach((x, i) => assignTo(x, items[i], sc, line));
        return;
      }
      if (t.k === "idx") {
        const obj = evalE(t.a, sc), i = evalE(t.i, sc);
        if (!Array.isArray(obj)) fail(`Can't change items in a ${typeName(obj)}`, line);
        obj[index(obj.length, i, line)] = v; return;
      }
      fail("You can only assign to a variable name", line);
    }
    function index(len, i, line) {
      if (!isInt(i)) fail(`List positions must be whole numbers (got ${repr(i)})`, line);
      const k = +i < 0 ? len + +i : +i;
      if (k < 0 || k >= len) fail(`Position ${+i} is outside the list (it has ${len} item${len === 1 ? "" : "s"})`, line);
      return k;
    }
    function cmp2(a, b, line) {
      if (isNum(a) && isNum(b)) return nv(a) < nv(b) ? -1 : nv(a) > nv(b) ? 1 : 0;
      if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
      const sa = seq(a), sb = seq(b);
      if (sa && sb) { for (let i = 0; i < Math.min(sa.length, sb.length); i++) { const c = cmp2(sa[i], sb[i], line); if (c) return c; } return sa.length - sb.length; }
      fail(`Can't compare ${typeName(a)} with ${typeName(b)}`, line);
    }
    function binop(op, a, b, line) {
      if (a instanceof PSensor || b instanceof PSensor) fail("distance() can only be compared with a number inside wait_until(...)", line);
      if (op === "+") {
        if (isNum(a) && isNum(b)) return mkNum(nv(a) + nv(b), a instanceof PFloat || b instanceof PFloat);
        if (typeof a === "string" && typeof b === "string") return a + b;
        if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
        if (a instanceof PTuple && b instanceof PTuple) return new PTuple(a.a.concat(b.a));
        if (typeof a === "string" || typeof b === "string") fail(`Can't add text and ${typeName(typeof a === "string" ? b : a)}. Use str() or an f-string, like f"Score {n}"`, line);
        fail(`Can't add ${typeName(a)} and ${typeName(b)}`, line);
      }
      if (op === "*") {
        if (isNum(a) && isNum(b)) return mkNum(nv(a) * nv(b), a instanceof PFloat || b instanceof PFloat);
        const [s, n] = isInt(b) ? [a, b] : [b, a];
        if (isInt(n) && typeof s === "string") return s.repeat(Math.max(0, +n));
        if (isInt(n) && Array.isArray(s)) { let r = []; for (let i = 0; i < +n; i++) r = r.concat(s); return r; }
        fail(`Can't multiply ${typeName(a)} by ${typeName(b)}`, line);
      }
      if (op === "%" && typeof a === "string") fail("Use an f-string for formatting text, like f\"{x:.1f}\"", line);
      if (!isNum(a) || !isNum(b)) fail(`'${op}' needs numbers (got ${typeName(a)} and ${typeName(b)})`, line);
      const x = nv(a), y = nv(b), f = a instanceof PFloat || b instanceof PFloat;
      switch (op) {
        case "-": return mkNum(x - y, f);
        case "/": if (y === 0) fail("Division by zero", line); return new PFloat(x / y);
        case "//": if (y === 0) fail("Division by zero", line); return mkNum(Math.floor(x / y), f);
        case "%": if (y === 0) fail("Division by zero", line); return mkNum(x - y * Math.floor(x / y), f);
        case "**": return (!f && y >= 0) ? Math.pow(x, y) : new PFloat(Math.pow(x, y));
        case "<<": case ">>": case "&": case "|": case "^":
          if (f) fail(`'${op}' needs whole numbers`, line);
          return op === "<<" ? x * Math.pow(2, y) : op === ">>" ? Math.floor(x / Math.pow(2, y)) : op === "&" ? x & y : op === "|" ? x | y : x ^ y;
        case "@": fail("'@' isn't supported", line);
      }
      fail(`Unknown operator ${op}`, line);
    }
    function compareOp(op, a, b, line) {
      if (a instanceof PSensor || b instanceof PSensor) {
        const flip = b instanceof PSensor;
        const s = flip ? b : a, n = flip ? a : b;
        if (!isNum(n)) fail("Compare distance() with a number of centimetres, like distance(5) < 20", line);
        let o = op;
        if (flip) o = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" }[op] || op;
        if (!["<", ">", "<=", ">="].includes(o)) fail("distance() works with < or >, like distance(5) < 20", line);
        const cm = Math.max(1, Math.min(400, Math.round(nv(n))));
        return new PCond(s.id, o[0], cm);
      }
      switch (op) {
        case "==": return eq(a, b);
        case "!=": return !eq(a, b);
        case "<": return cmp2(a, b, line) < 0;
        case ">": return cmp2(a, b, line) > 0;
        case "<=": return cmp2(a, b, line) <= 0;
        case ">=": return cmp2(a, b, line) >= 0;
        case "is": return a === b || (a === null && b === null);
        case "is not": return !(a === b || (a === null && b === null));
        case "in": case "not in": {
          let r;
          if (typeof b === "string") { if (typeof a !== "string") fail("'in' with text needs text on the left", line); r = b.includes(a); }
          else if (b instanceof PRange) r = isInt(a) && toList(b, line).includes(+a);
          else if (seq(b)) r = seq(b).some(x => eq(x, a));
          else fail(`Can't use 'in' with ${typeName(b)}`, line);
          return op === "in" ? r : !r;
        }
      }
    }
    function fmtValue(v, spec, conv, line) {
      if (conv === "r") v = repr(v);
      if (spec === null || spec === "") return str(v);
      const m = /^([<>^]?)(\d*)(?:\.(\d+))?([fdx%s]?)$/.exec(spec);
      if (!m) fail(`The f-string format ':${spec}' isn't supported (try :.1f or :3d)`, line);
      let s;
      const [, align, width, prec, type] = m;
      if (type === "f" || type === "%") { if (!isNum(v)) fail("':f' needs a number", line); s = (nv(v) * (type === "%" ? 100 : 1)).toFixed(prec === undefined ? 6 : +prec) + (type === "%" ? "%" : ""); }
      else if (type === "d") { if (!isInt(v)) fail("':d' needs a whole number", line); s = String(+v); }
      else if (type === "x") { if (!isInt(v)) fail("':x' needs a whole number", line); s = (+v).toString(16); }
      else s = prec !== undefined && isNum(v) ? nv(v).toFixed(+prec) : str(v);
      const w = width ? +width : 0;
      if (s.length < w) {
        const pad = w - s.length, a = align || (isNum(v) ? ">" : "<");
        s = a === ">" ? " ".repeat(pad) + s : a === "^" ? " ".repeat(pad >> 1) + s + " ".repeat(pad - (pad >> 1)) : s + " ".repeat(pad);
      }
      return s;
    }
    function attr(obj, name, line) {
      if (obj instanceof PModule) {
        if (obj === randomMod) fail("Random numbers can't be picked ahead of time. Use the colour \"random\" instead: each tile picks its own colour while the script runs", line);
        if (!(name in obj.attrs)) fail(`${obj.name} has no '${name}'`, line);
        return obj.attrs[name];
      }
      const LIST_M = ["append", "extend", "insert", "pop", "index", "count", "reverse", "remove", "copy", "clear", "sort"];
      const STR_M = ["upper", "lower", "title", "capitalize", "strip", "lstrip", "rstrip", "replace", "split", "join", "startswith", "endswith", "center", "zfill", "count", "find"];
      if (Array.isArray(obj) && LIST_M.includes(name)) return new PBound(obj, name);
      if (obj instanceof PTuple && (name === "index" || name === "count")) return new PBound(obj.a, name);
      if (typeof obj === "string" && STR_M.includes(name)) return new PBound(obj, name);
      fail(`${typeName(obj)} has no '${name}'`, line);
    }
    function callBound(b, a, line) {
      const o = b.obj;
      if (Array.isArray(o)) {
        switch (b.name) {
          case "append": o.push(a[0]); return null;
          case "extend": o.push(...toList(a[0], line)); return null;
          case "insert": o.splice(+a[0] < 0 ? Math.max(0, o.length + +a[0]) : +a[0], 0, a[1]); return null;
          case "pop": { if (!o.length) fail("pop() from an empty list", line); const k = a.length ? index(o.length, a[0], line) : o.length - 1; return o.splice(k, 1)[0]; }
          case "index": { const k = o.findIndex(x => eq(x, a[0])); if (k < 0) fail(`${repr(a[0])} isn't in the list`, line); return k; }
          case "count": return o.filter(x => eq(x, a[0])).length;
          case "reverse": o.reverse(); return null;
          case "remove": { const k = o.findIndex(x => eq(x, a[0])); if (k < 0) fail(`${repr(a[0])} isn't in the list`, line); o.splice(k, 1); return null; }
          case "copy": return o.slice();
          case "clear": o.length = 0; return null;
          case "sort": o.sort((x, y) => cmp2(x, y, line)); return null;
        }
      }
      const s = o;
      switch (b.name) {
        case "upper": return s.toUpperCase();
        case "lower": return s.toLowerCase();
        case "title": return s.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
        case "capitalize": return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s;
        case "strip": return s.trim();
        case "lstrip": return s.replace(/^\s+/, "");
        case "rstrip": return s.replace(/\s+$/, "");
        case "replace": return s.split(str(a[0])).join(str(a[1]));
        case "split": return a.length && a[0] !== null ? s.split(str(a[0])) : s.split(/\s+/).filter(Boolean);
        case "join": return toList(a[0], line).map(x => { if (typeof x !== "string") fail("join() needs a list of text", line); return x; }).join(s);
        case "startswith": return s.startsWith(str(a[0]));
        case "endswith": return s.endsWith(str(a[0]));
        case "center": { const w = +a[0], pad = Math.max(0, w - s.length); return " ".repeat(pad >> 1) + s + " ".repeat(pad - (pad >> 1)); }
        case "zfill": return s.padStart(+a[0], "0");
        case "count": return s.split(str(a[0])).length - 1;
        case "find": return s.indexOf(str(a[0]));
      }
      fail(`'${b.name}' isn't supported`, line);
    }
    function callFunc(f, args, kw, line) {
      if (callDepth > 40) fail(`${f.name}() keeps calling itself; the script would never finish`, line);
      const sc = { vars: new Map(), parent: f.scope, globals: new Set(), fn: f };
      if (args.length > f.params.length) fail(`${f.name}() takes ${f.params.length} value${f.params.length === 1 ? "" : "s"} but got ${args.length}`, line);
      f.params.forEach((p, i) => { if (i < args.length) sc.vars.set(p.name, args[i]); });
      for (const k in kw) {
        if (!f.params.some(p => p.name === k)) fail(`${f.name}() has no input called '${k}'`, line);
        if (sc.vars.has(k)) fail(`${f.name}() got '${k}' twice`, line);
        sc.vars.set(k, kw[k]);
      }
      for (const p of f.params) if (!sc.vars.has(p.name)) {
        if (!p.hasDef) fail(`${f.name}() is missing its '${p.name}' input`, line);
        sc.vars.set(p.name, p.defVal);
      }
      callDepth++;
      try {
        const r = execBlock(f.body, sc);
        if (r === BRK || r === CONT) fail("'break' and 'continue' only work inside a loop", line);
        return r && "ret" in r ? r.ret : null;
      } finally { callDepth--; }
    }
    function evalE(e, sc) {
      switch (e.k) {
        case "num": return e.f ? new PFloat(e.v) : e.v;
        case "str": return e.v;
        case "fstr": return e.parts.map(p => typeof p === "string" ? p : fmtValue(evalE(p.e, sc), p.spec, p.conv, e.line)).join("");
        case "const": return e.v;
        case "name": return lookup(sc, e.id, e.line);
        case "tuple": return new PTuple(e.items.map(x => evalE(x, sc)));
        case "list": return e.items.map(x => evalE(x, sc));
        case "bin": return binop(e.op, evalE(e.a, sc), evalE(e.b, sc), e.line);
        case "un": {
          const v = evalE(e.a, sc);
          if (!isNum(v)) fail(`'${e.op}' needs a number`, e.line);
          if (e.op === "~") return ~nv(v);
          return mkNum(e.op === "-" ? -nv(v) : nv(v), v instanceof PFloat);
        }
        case "not": return !truth(evalE(e.a, sc), e.line);
        case "bool": { const a = evalE(e.a, sc); if (e.op === "and") return truth(a, e.line) ? evalE(e.b, sc) : a; return truth(a, e.line) ? a : evalE(e.b, sc); }
        case "cmp": {
          let left = evalE(e.items[0], sc);
          if (e.ops.length === 1) return compareOp(e.ops[0], left, evalE(e.items[1], sc), e.line);
          for (let i = 0; i < e.ops.length; i++) {
            const right = evalE(e.items[i + 1], sc), r = compareOp(e.ops[i], left, right, e.line);
            if (r instanceof PCond) fail("Use one comparison with distance(), like distance(5) < 20", e.line);
            if (!r) return false;
            left = right;
          }
          return true;
        }
        case "ifexp": return truth(evalE(e.c, sc), e.line) ? evalE(e.a, sc) : evalE(e.b, sc);
        case "call": {
          const fn = evalE(e.fn, sc);
          const args = e.args.map(x => evalE(x, sc)), kw = {};
          for (const [k, v] of e.kw) kw[k] = evalE(v, sc);
          if (fn instanceof PFunc) return callFunc(fn, args, kw, e.line);
          if (fn instanceof PBuiltin) return fn.fn(args, kw, e.line);
          if (fn instanceof PBound) return callBound(fn, args, e.line);
          if (typeof fn === "string") fail(`'${fn}' is text, not a function. Did you forget a comma?`, e.line);
          fail(`A ${typeName(fn)} can't be called like a function`, e.line);
        }
        case "idx": {
          const a = evalE(e.a, sc), i = evalE(e.i, sc);
          if (typeof a === "string") return a[index(a.length, i, e.line)];
          if (seq(a)) return seq(a)[index(seq(a).length, i, e.line)];
          if (a instanceof PRange) { const l = toList(a, e.line); return l[index(l.length, i, e.line)]; }
          fail(`Can't use [ ] on ${typeName(a)}`, e.line);
        }
        case "slice": {
          const a = evalE(e.a, sc);
          const items = typeof a === "string" ? [...a] : toList(a, e.line);
          const n = items.length, st = e.st ? +evalE(e.st, sc) : 1;
          if (!st) fail("Slice step can't be 0", e.line);
          const norm = (v, d) => { if (v === null || v === undefined) return d; v = +v; return v < 0 ? Math.max(st < 0 ? -1 : 0, n + v) : Math.min(v, st < 0 ? n - 1 : n); };
          const lo = norm(e.lo ? evalE(e.lo, sc) : null, st > 0 ? 0 : n - 1), hi = norm(e.hi ? evalE(e.hi, sc) : null, st > 0 ? n : -1);
          const out = [];
          for (let i = lo; st > 0 ? i < hi : i > hi; i += st) out.push(items[i]);
          return typeof a === "string" ? out.join("") : a instanceof PTuple ? new PTuple(out) : out;
        }
        case "attr": return attr(evalE(e.a, sc), e.name, e.line);
      }
      fail("Couldn't work this out", e.line);
    }
    function snapshot(sc) {
      const parts = [];
      for (let s = sc; s; s = s.parent) for (const [k, v] of s.vars) {
        if (v instanceof PFunc || v instanceof PModule || v instanceof PBuiltin) continue;
        parts.push(k + "=" + (typeof v === "string" ? JSON.stringify(v) : str(v, true)));
      }
      return parts.join(";");
    }
    function changedVars(a, b) {
      const pa = new Map(a.split(";").filter(Boolean).map(x => x.split("="))), out = [];
      for (const x of b.split(";").filter(Boolean)) { const [k, v] = x.split("="); if (pa.get(k) !== v) out.push(k); }
      return out;
    }
    function execBlock(stmts, sc) { for (const s of stmts) { const r = exec(s, sc); if (r) return r; } return null; }
    function exec(s, sc) {
      if (++steps > 400000) fail("This takes too long to work out. Is there a loop that never ends?", s.line);
      switch (s.k) {
        case "expr": evalE(s.e, sc); return null;
        case "assign": { const v = evalE(s.value, sc); for (const t of s.targets) assignTo(t, v, sc, s.line); stats.vars = true; return null; }
        case "aug": {
          const curV = evalE(s.target, sc);
          let v;
          if (s.op === "+" && Array.isArray(curV)) { curV.push(...toList(evalE(s.value, sc), s.line)); v = curV; }
          else v = binop(s.op, curV, evalE(s.value, sc), s.line);
          assignTo(s.target, v, sc, s.line); stats.vars = true; return null;
        }
        case "pass": return null;
        case "global": for (const n of s.names) sc.globals.add(n); return null;
        case "import":
          for (const m of s.mods) {
            const mod = { time: timeMod, nexttile: tileMod, random: randomMod }[m.name];
            if (!mod) fail(`Only the nexttile and time modules are available (not ${m.name})`, s.line);
            setVar(sc, m.as || m.name, mod);
          }
          return null;
        case "from": {
          const mod = { time: timeMod, nexttile: tileMod, random: randomMod }[s.mod];
          if (!mod) fail(`Only the nexttile and time modules are available (not ${s.mod})`, s.line);
          if (mod === randomMod) attr(mod, "x", s.line);
          if (s.names[0] === "*") { if (mod === timeMod) setVar(sc, "sleep", BUILTINS.get("sleep")); return null; }
          for (const [n, as] of s.names) setVar(sc, as, attr(mod, n, s.line));
          return null;
        }
        case "break": return BRK;
        case "continue": return CONT;
        case "return":
          if (!sc.fn) fail("'return' only works inside a def", s.line);
          return { ret: s.e ? evalE(s.e, sc) : null };
        case "def":
          setVar(sc, s.name, new PFunc(s.name, s.params.map(p => ({ name: p.name, hasDef: !!p.def, defVal: p.def ? evalE(p.def, sc) : undefined })), s.body, sc));
          stats.defs = true; return null;
        case "if":
          for (const t of s.tests) if (truth(evalE(t.c, sc), s.line)) return execBlock(t.body, sc);
          return s.orelse ? execBlock(s.orelse, sc) : null;
        case "for": {
          const items = toList(evalE(s.iter, sc), s.line);
          const chunks = []; let ret = null;
          for (const v of items) {
            const { lines, r } = capture(() => { assignTo(s.target, v, sc, s.line); return execBlock(s.body, sc); });
            chunks.push(lines);
            if (r === BRK) break;
            if (r && "ret" in r) { ret = r; break; }
          }
          emitPasses(chunks, s.line);
          return ret;
        }
        case "while": {
          const chunks = [], states = [];
          for (let k = 0; ; k++) {
            const c = evalE(s.c, sc);
            if (c instanceof PCond || c instanceof PSensor)
              fail("A while loop can't watch the sensor yet. Use wait_until(distance(…) < …) to pause until it sees something", s.line);
            if (!truth(c, s.line)) { emitPasses(chunks, s.line); return null; }
            const snap = snapshot(sc), seen = states.indexOf(snap);
            if (seen >= 0) { emitForever(chunks.slice(0, seen), chunks.slice(seen), s.line); return null; }
            states.push(snap);
            if (k >= 2000) {
              const vars = changedVars(states[k - 1], snap);
              fail(`This loop keeps changing ${vars.length ? vars.map(v => "'" + v + "'").join(", ") : "its values"} every time round, so it never settles into a pattern ` +
                "the tiles can repeat. Use a for loop with a fixed count, or reset the value inside the loop", s.line);
            }
            const { lines, r } = capture(() => execBlock(s.body, sc));
            chunks.push(lines);
            if (r === BRK) { emitPasses(chunks, s.line); return null; }
            if (r && "ret" in r) { emitPasses(chunks, s.line); return r; }
          }
        }
      }
      fail("This kind of line isn't supported", s.line);
    }

    try {
      const ast = parse(src);
      const r = execBlock(ast, globalScope);
      if (r === BRK || r === CONT) fail("'break' and 'continue' only work inside a loop", null);
    } catch (e) {
      if (e instanceof PyErr) return { ok: false, line: e.pyLine || 1, err: e.message };
      if (e instanceof RangeError) return { ok: false, line: 1, err: "This script is nested too deeply to work out" };
      throw e;
    }
    const ts = out.map(l => "  ".repeat(l.d) + l.text).join("\n");
    return { ok: true, ts, map: out.map(l => l.line), stats };
  }

  // ------------------------------------------------------------------ TileScript -> Python
  function pyStr(s) { return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; }
  const secs = ms => String(Number((ms / 1000).toFixed(3)));
  function fromTileScript(text) {
    const pre = [];
    for (const raw of String(text).split("\n")) {
      const cm = raw.indexOf("//");
      if (cm >= 0 && raw.slice(0, cm).trim()) { pre.push(raw.slice(0, cm).replace(/\s+$/, "")); pre.push(raw.match(/^\s*/)[0] + "# " + raw.slice(cm + 2).trim()); }
      else if (cm >= 0) pre.push(raw.match(/^\s*/)[0] + "# " + raw.slice(cm + 2).trim());
      else pre.push(raw);
    }
    const { blocks } = parseTileScriptForPy(pre.join("\n"));
    const lines = ["from nexttile import *", ""];
    let lost = 0;
    const T = t => t === "all" ? "ALL" : String(t);
    const Cc = c => pyStr(c);
    (function walk(list, depth) {
      const ind = "    ".repeat(depth);
      if (depth && !list.some(b => b.type !== "comment")) lines.push(ind + "pass");
      for (const b of list) {
        const f = b.f;
        switch (b.type) {
          case "solid": lines.push(`${ind}led(${T(f.tile)}, ${Cc(f.color)})`); break;
          case "off": lines.push(`${ind}off(${T(f.tile)})`); break;
          case "fade": lines.push(`${ind}fade(${T(f.tile)}, ${Cc(f.color)}, ${secs(f.ms)})`); break;
          case "pixel": lines.push(`${ind}pixel(${T(f.tile)}, ${f.i}, ${Cc(f.color)})`); break;
          case "flash": lines.push(`${ind}flash(${T(f.tile)}, ${Cc(f.color)}, ${f.n})`); break;
          case "dim": lines.push(`${ind}dim(${T(f.tile)}, ${f.pct})`); break;
          case "blink": case "breathe": case "wave": case "chase": case "sparkle":
            lines.push(`${ind}${b.type}(${T(f.tile)}, ${Cc(f.color)}, every=${secs(f.ms)})`); break;
          case "rainbow": case "sunset": lines.push(`${ind}${b.type}(${T(f.tile)}, every=${secs(f.ms)})`); break;
          case "identify": lines.push(`${ind}identify(${T(f.tile)})`); break;
          case "wait": lines.push(`${ind}wait(${f.unit === "s" ? String(Number(f.n)) : secs(f.n)})`); break;
          case "waittouch": lines.push(`${ind}wait_touch()`); break;
          case "waitsensor": lines.push(`${ind}wait_until(distance(${f.tile}) ${f.cmp} ${f.cm})`); break;
          case "repeat": lines.push(`${ind}for _ in range(${f.n}):`); walk(b.kids, depth + 1); break;
          case "forever": lines.push(`${ind}while True:`); walk(b.kids, depth + 1); break;
          case "show": lines.push(`${ind}show(${pyStr(f.text)})`); break;
          case "bright": lines.push(`${ind}brightness(${f.pct})`); break;
          case "stop": lines.push(`${ind}stop()`); break;
          case "comment": lines.push(`${ind}# ${f.text}`); break;
          default: lines.push(`${ind}# (couldn't convert) ${f.text}`); lost++; break;
        }
      }
    })(blocks, 0);
    return { py: lines.join("\n"), lost };
  }

  // ------------------------------------------------------------------ storage on the hub
  // The hub only understands TileScript, so a Python script is saved as the
  // compiled TileScript followed by its Python source in "#py|" comment lines.
  const MARK = "#py|";
  const pack = (ts, py) => (ts ? ts + "\n" : "") + py.replace(/\s+$/, "").split("\n").map(l => MARK + l.replace(/\s+$/, "")).join("\n");
  function unpack(text) {
    const lines = String(text).split("\n");
    if (!lines.some(l => l.startsWith(MARK))) return null;
    return lines.filter(l => l.startsWith(MARK)).map(l => l.slice(MARK.length)).join("\n");
  }

  const HELP = [
    ["led(tile, colour)", "set a tile's colour", 'led(1, "red")'],
    ["off(tile)", "turn a tile off", "off(ALL)"],
    ["fade(tile, colour, seconds)", "fade to a colour", 'fade(ALL, "purple", 2)'],
    ["blink / breathe / wave / chase / sparkle", "effects, every = seconds", 'blink(1, "red", every=0.5)'],
    ["rainbow(tile, every) / sunset(tile, every)", "colour cycles", "rainbow(ALL, every=3)"],
    ["pixel(tile, number, colour)", "one pixel (0-9)", 'pixel(2, 0, "blue")'],
    ["flash(tile, colour, times)", "quick flashes", 'flash(ALL, "white", 3)'],
    ["dim(tile, percent) / brightness(percent)", "brightness", "brightness(60)"],
    ["identify(tile)", "flash white so you can find it", "identify(3)"],
    ["wait(seconds) / sleep(seconds)", "pause", "wait(1.5)"],
    ["wait_touch()", "pause until the touch pad is tapped", "wait_touch()"],
    ["wait_until(distance(t) < cm)", "pause for the distance sensor (sandbox)", "wait_until(distance(5) < 20)"],
    ["show(text) / print(...)", "text on the control tile's screen", 'show(f"Score {n}")'],
    ["stop()", "end the script", "stop()"],
  ];
  return { compile, fromTileScript, pack, unpack, HELP, API_NAMES, tokenize };
})();
if (typeof module !== "undefined") module.exports = Py;
export default Py;
