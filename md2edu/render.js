/* Markdown → Word 富文本：清理、结构化渲染、LaTeX 转 MathML。
   纯函数，不碰 DOM，方便单独测试。挂到 window.ChalkleeMd。 */
(function (global) {
  "use strict";

  var MATHML_NS = "http://www.w3.org/1998/Math/MathML";
  var MAX_DEPTH = 64;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* ================= 1. 预处理：修 AI 常写错的公式 ================= */

  /* 把 \dfrac12、\frac a b、\frac{1}2 补全成 \dfrac{1}{2}，否则解析器读不下去。 */
  function fixFracBraces(text) {
    var fracRe = /\\(dfrac|frac|tfrac)\s*(\{[^{}]*\}|[0-9a-zA-Z])\s*(\{[^{}]*\}|[0-9a-zA-Z])/g;
    var current = String(text);
    var previous;
    do {
      previous = current;
      current = current.replace(fracRe, function (match, cmd, a, b) {
        var wrap = function (piece) { return piece.charAt(0) === "{" ? piece : "{" + piece + "}"; };
        return "\\" + cmd + wrap(a) + wrap(b);
      });
    } while (current !== previous);
    return current;
  }

  function normalizeAI(text) {
    var result = String(text == null ? "" : text).replace(/\r\n?/g, "\n");
    result = fixFracBraces(result);
    result = result.replace(/\\frac(?![a-zA-Z])/g, "\\dfrac");
    result = result.replace(/\\dfracdfrac/g, "\\dfrac");
    result = result.replace(/\n{3,}/g, "\n\n");
    return result;
  }

  /* ================= 2. LaTeX → MathML ================= */

  var GREEK = {
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ϵ", varepsilon: "ε", zeta: "ζ",
    eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν",
    xi: "ξ", omicron: "ο", pi: "π", rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς", tau: "τ",
    upsilon: "υ", phi: "ϕ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
    Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ",
    Upsilon: "Υ", Phi: "Φ", Psi: "Ψ", Omega: "Ω"
  };

  var OPS = {
    times: "×", div: "÷", pm: "±", mp: "∓", cdot: "⋅", ast: "∗", star: "⋆", circ: "∘",
    bullet: "∙", oplus: "⊕", ominus: "⊖", odot: "⊙", otimes: "⊗",
    le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", equiv: "≡",
    sim: "∼", simeq: "≃", cong: "≅", propto: "∝", ll: "≪", gg: "≫",
    infty: "∞", angle: "∠", triangle: "△", measuredangle: "∡", square: "□", Box: "□",
    parallel: "∥", nparallel: "∦", perp: "⊥", degree: "°", prime: "′", backslash: "∖",
    ldots: "…", cdots: "⋯", dots: "…", vdots: "⋮", ddots: "⋱",
    to: "→", rightarrow: "→", leftarrow: "←", Rightarrow: "⇒", Leftarrow: "⇐",
    leftrightarrow: "↔", Leftrightarrow: "⇔", mapsto: "↦", uparrow: "↑", downarrow: "↓",
    in: "∈", notin: "∉", ni: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇",
    cup: "∪", cap: "∩", setminus: "∖", emptyset: "∅", varnothing: "∅",
    forall: "∀", exists: "∃", neg: "¬", land: "∧", lor: "∨", therefore: "∴", because: "∵",
    mid: "∣", vert: "|", Vert: "‖", langle: "⟨", rangle: "⟩",
    lfloor: "⌊", rfloor: "⌋", lceil: "⌈", rceil: "⌉", partial: "∂", nabla: "∇",
    checkmark: "✓", hbar: "ℏ", ell: "ℓ", aleph: "ℵ", dag: "†", ddag: "‡", S: "§"
  };

  var FUNCTIONS = {
    sin: 1, cos: 1, tan: 1, cot: 1, sec: 1, csc: 1, arcsin: 1, arccos: 1, arctan: 1,
    sinh: 1, cosh: 1, tanh: 1, log: 1, ln: 1, lg: 1, exp: 1, lim: 1, limsup: 1, liminf: 1,
    max: 1, min: 1, sup: 1, inf: 1, gcd: 1, det: 1, dim: 1, ker: 1, deg: 1, arg: 1
  };

  var BIG_OPS = {
    sum: "∑", prod: "∏", coprod: "∐", bigcup: "⋃", bigcap: "⋂", bigoplus: "⨁",
    int: "∫", iint: "∬", iiint: "∭", oint: "∮"
  };

  /* 上下限写在符号正上 / 正下的算符，其余（积分号）写在角上更像教材。 */
  var UNDER_OVER = {
    "∑": 1, "∏": 1, "∐": 1, "⋃": 1, "⋂": 1, "⨁": 1,
    lim: 1, limsup: 1, liminf: 1, max: 1, min: 1
  };

  var MATRIX_ENVS = {
    matrix: ["", ""], pmatrix: ["(", ")"], bmatrix: ["[", "]"],
    Bmatrix: ["{", "}"], vmatrix: ["|", "|"], Vmatrix: ["‖", "‖"]
  };

  var ACCENTS = {
    overline: ["¯", "over"], bar: ["¯", "over"], vec: ["→", "over"], overrightarrow: ["→", "over"],
    hat: ["ˆ", "over"], widehat: ["ˆ", "over"], dot: ["˙", "over"], ddot: ["¨", "over"],
    underline: ["_", "under"]
  };

  function isLetter(ch) {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
  }

  function isDigit(ch) {
    return ch >= "0" && ch <= "9";
  }

  function skipSpaces(state) {
    while (state.pos < state.src.length) {
      var ch = state.src.charAt(state.pos);
      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") state.pos++;
      else break;
    }
  }

  function readRawGroup(state) {
    skipSpaces(state);
    if (state.src.charAt(state.pos) !== "{") return "";
    state.pos++;
    var start = state.pos;
    var depth = 1;
    while (state.pos < state.src.length) {
      var ch = state.src.charAt(state.pos);
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) break;
      }
      state.pos++;
    }
    var text = state.src.slice(start, state.pos);
    if (state.src.charAt(state.pos) === "}") state.pos++;
    return text;
  }

  function skipOptionalBracket(state) {
    skipSpaces(state);
    if (state.src.charAt(state.pos) !== "[") return;
    var end = state.src.indexOf("]", state.pos);
    state.pos = end === -1 ? state.src.length : end + 1;
  }

  var DELIMITERS = {
    "{": "{", "}": "}", "|": "‖", langle: "⟨", rangle: "⟩", lfloor: "⌊", rfloor: "⌋",
    lceil: "⌈", rceil: "⌉", vert: "|", Vert: "‖", "\\": ""
  };

  function readDelimiter(state) {
    skipSpaces(state);
    var ch = state.src.charAt(state.pos);
    if (ch === "\\") {
      state.pos++;
      var next = state.src.charAt(state.pos);
      if (isLetter(next)) {
        var name = "";
        while (state.pos < state.src.length && isLetter(state.src.charAt(state.pos))) {
          name += state.src.charAt(state.pos);
          state.pos++;
        }
        return DELIMITERS[name] || "";
      }
      state.pos++;
      return ch === next ? "" : (DELIMITERS[next] || next);
    }
    state.pos++;
    return ch === "." ? "" : ch;
  }

  function parseLatex(tex) {
    var state = { src: String(tex), pos: 0, depth: 0 };
    var row = readRow(state, {});
    return row;
  }

  function readRow(state, options) {
    var items = [];
    var stopChar = options.stopChar || "";
    while (state.pos < state.src.length) {
      skipSpaces(state);
      if (state.pos >= state.src.length) break;
      var ch = state.src.charAt(state.pos);
      if (stopChar && ch === stopChar) break;
      if (ch === "}") break;
      if (options.stopAtRight && state.src.startsWith("\\right", state.pos)) break;
      if (options.stopAtEnd && state.src.startsWith("\\end", state.pos)) break;
      if (ch === "&") {
        state.pos++;
        items.push({ type: "amp" });
        continue;
      }
      if (ch === "\\" && state.src.charAt(state.pos + 1) === "\\") {
        state.pos += 2;
        skipOptionalBracket(state);
        items.push({ type: "break" });
        continue;
      }
      var node = readNode(state);
      if (!node) {
        state.pos++;
        continue;
      }
      items.push(node);
    }
    return { type: "row", items: items };
  }

  function readNode(state) {
    var base = readAtom(state);
    if (!base) return null;
    var sub = null;
    var sup = null;
    for (;;) {
      skipSpaces(state);
      var ch = state.src.charAt(state.pos);
      if (ch === "^" || ch === "_") {
        state.pos++;
        var arg = readScriptArg(state);
        if (ch === "^") sup = arg;
        else sub = arg;
        continue;
      }
      if (ch === "'") {
        state.pos++;
        var prime = { type: "op", text: "′" };
        sup = sup ? { type: "row", items: [sup, prime] } : prime;
        continue;
      }
      break;
    }
    if (!sub && !sup) return base;
    return { type: "script", base: base, sub: sub, sup: sup };
  }

  function readScriptArg(state) {
    skipSpaces(state);
    if (state.src.charAt(state.pos) === "{") {
      state.pos++;
      var row = readRow(state, { stopChar: "}" });
      if (state.src.charAt(state.pos) === "}") state.pos++;
      return row;
    }
    return readAtom(state) || { type: "row", items: [] };
  }

  function readAtom(state) {
    skipSpaces(state);
    if (state.pos >= state.src.length) return null;
    var ch = state.src.charAt(state.pos);
    if (state.depth > MAX_DEPTH) return null;
    if (ch === "{") {
      state.pos++;
      state.depth++;
      var row = readRow(state, { stopChar: "}" });
      state.depth--;
      if (state.src.charAt(state.pos) === "}") state.pos++;
      return row;
    }
    if (ch === "\\") return readCommand(state);
    if (isDigit(ch) || (ch === "." && isDigit(state.src.charAt(state.pos + 1)))) {
      var number = "";
      while (state.pos < state.src.length) {
        var digit = state.src.charAt(state.pos);
        if (isDigit(digit)) number += digit;
        else if (digit === "." && isDigit(state.src.charAt(state.pos + 1)) && number.indexOf(".") === -1) number += digit;
        else break;
        state.pos++;
      }
      return { type: "num", text: number };
    }
    if (isLetter(ch)) {
      state.pos++;
      return { type: "id", text: ch };
    }
    state.pos++;
    if (ch === "~") return { type: "space", width: "0.25em" };
    if (ch === "-") return { type: "op", text: "−" };
    if (ch === "*") return { type: "op", text: "∗" };
    if (ch === "'") return { type: "op", text: "′" };
    if ("+-=<>()[]|/!?:;,.".indexOf(ch) !== -1) return { type: "op", text: ch };
    if (ch === " ") return null;
    return { type: "text", text: ch };
  }

  function readCommand(state) {
    state.pos++;
    if (state.pos >= state.src.length) return null;
    var ch = state.src.charAt(state.pos);
    if (!isLetter(ch)) {
      state.pos++;
      return commandByChar(ch);
    }
    var name = "";
    while (state.pos < state.src.length && isLetter(state.src.charAt(state.pos))) {
      name += state.src.charAt(state.pos);
      state.pos++;
    }
    return commandByName(state, name);
  }

  function commandByChar(ch) {
    switch (ch) {
      case ",": return { type: "space", width: "0.167em" };
      case ":": return { type: "space", width: "0.222em" };
      case ";": return { type: "space", width: "0.278em" };
      case "!": return { type: "space", width: "-0.167em" };
      case " ": return { type: "space", width: "0.25em" };
      case "\\": return { type: "break" };
      case "{": return { type: "op", text: "{" };
      case "}": return { type: "op", text: "}" };
      case "|": return { type: "op", text: "‖" };
      case "-": return { type: "space", width: "0.2em" };
      default: return { type: "op", text: ch };
    }
  }

  function commandByName(state, name) {
    switch (name) {
      case "frac":
      case "dfrac":
      case "tfrac":
      case "cfrac":
        return { type: "frac", num: readAtom(state), den: readAtom(state) };
      case "binom":
        return { type: "frac", num: readAtom(state), den: readAtom(state), noLine: true, open: "(", close: ")" };
      case "sqrt": {
        var index = null;
        skipSpaces(state);
        if (state.src.charAt(state.pos) === "[") {
          state.pos++;
          index = readRow(state, { stopChar: "]" });
          if (state.src.charAt(state.pos) === "]") state.pos++;
        }
        return { type: "sqrt", index: index, body: readAtom(state) };
      }
      case "text":
      case "mbox":
      case "textrm":
      case "mathrm":
      case "operatorname":
        return { type: "text", text: readRawGroup(state) };
      case "mathbf":
      case "textbf":
        return { type: "styled", style: "bold", body: readRawGroup(state) };
      case "mathbb":
      case "mathcal":
      case "mathit":
      case "mathsf":
      case "mathtt":
        return { type: "text", text: readRawGroup(state) };
      case "left": {
        var open = readDelimiter(state);
        var body = readRow(state, { stopAtRight: true });
        var close = "";
        if (state.src.startsWith("\\right", state.pos)) {
          state.pos += 6;
          close = readDelimiter(state);
        }
        return { type: "fenced", open: open, close: close, body: body };
      }
      case "right":
        return null;
      case "begin": {
        var envName = readRawGroup(state);
        /* array / tabular 后面还跟着列格式 {l}，那不是内容 */
        if (envName === "array" || envName === "alignedat" || envName === "alignat" || envName === "tabular") {
          skipSpaces(state);
          if (state.src.charAt(state.pos) === "{") readRawGroup(state);
        }
        return parseEnvironment(state, envName);
      }
      case "end":
        return null;
      case "overline":
      case "bar":
      case "vec":
      case "overrightarrow":
      case "hat":
      case "widehat":
      case "dot":
      case "ddot":
      case "underline": {
        var accent = ACCENTS[name];
        return { type: "accent", mark: accent[0], position: accent[1], body: readAtom(state) };
      }
      case "quad":
        return { type: "space", width: "1em" };
      case "qquad":
        return { type: "space", width: "2em" };
      case "displaystyle":
      case "textstyle":
      case "limits":
      case "nolimits":
        return { type: "space", width: "0em" };
      case "big":
      case "Big":
      case "bigg":
      case "Bigg":
      case "bigl":
      case "bigr":
      case "Bigl":
      case "Bigr":
        return { type: "op", text: readDelimiter(state) };
      default:
        break;
    }
    if (BIG_OPS[name]) return { type: "op", text: BIG_OPS[name], large: true };
    if (FUNCTIONS[name]) return { type: "func", text: name };
    if (GREEK[name]) return { type: "id", text: GREEK[name] };
    if (OPS[name]) return { type: "op", text: OPS[name] };
    return { type: "text", text: "\\" + name };
  }

  function parseEnvironment(state, name) {
    var rows = [];
    var cells = [];
    var items = [];
    var endTag = "\\end{" + name + "}";
    var flushCell = function () {
      cells.push({ type: "row", items: items });
      items = [];
    };
    var flushRow = function () {
      flushCell();
      rows.push(cells);
      cells = [];
    };
    while (state.pos < state.src.length) {
      skipSpaces(state);
      if (state.src.startsWith(endTag, state.pos)) {
        state.pos += endTag.length;
        break;
      }
      if (state.src.startsWith("\\end", state.pos)) {
        state.pos += 4;
        readRawGroup(state);
        break;
      }
      var ch = state.src.charAt(state.pos);
      if (ch === "&") {
        state.pos++;
        flushCell();
        continue;
      }
      if (ch === "\\" && state.src.charAt(state.pos + 1) === "\\") {
        state.pos += 2;
        skipOptionalBracket(state);
        flushRow();
        continue;
      }
      var node = readNode(state);
      if (!node) {
        state.pos++;
        continue;
      }
      items.push(node);
    }
    if (items.length || cells.length) flushRow();
    if (name === "cases") return { type: "cases", rows: rows };
    if (MATRIX_ENVS[name]) return { type: "matrix", rows: rows, open: MATRIX_ENVS[name][0], close: MATRIX_ENVS[name][1] };
    return { type: "matrix", rows: rows, open: "", close: "" };
  }

  function isBigOp(node) {
    if (!node) return false;
    if (node.type !== "op" && node.type !== "func") return false;
    return UNDER_OVER[node.text] === 1;
  }

  function wrap(node) {
    if (!node) return "<mrow></mrow>";
    if (node.type === "row") return "<mrow>" + renderItems(node.items) + "</mrow>";
    return "<mrow>" + renderNode(node) + "</mrow>";
  }

  function renderItems(items) {
    var out = "";
    for (var i = 0; i < items.length; i++) {
      if (items[i].type === "amp" || items[i].type === "break") continue;
      out += renderNode(items[i]);
    }
    return out;
  }

  function renderTable(rows) {
    var body = "";
    for (var r = 0; r < rows.length; r++) {
      body += "<mtr>";
      for (var c = 0; c < rows[r].length; c++) body += "<mtd>" + wrap(rows[r][c]) + "</mtd>";
      body += "</mtr>";
    }
    return "<mtable>" + body + "</mtable>";
  }

  function renderNode(node) {
    if (!node) return "";
    switch (node.type) {
      case "row":
        return "<mrow>" + renderItems(node.items) + "</mrow>";
      case "id":
        return "<mi>" + escapeHtml(node.text) + "</mi>";
      case "num":
        return "<mn>" + escapeHtml(node.text) + "</mn>";
      case "op":
        return node.large ? '<mo largeop="true">' + escapeHtml(node.text) + "</mo>" : "<mo>" + escapeHtml(node.text) + "</mo>";
      case "func":
        return "<mi>" + escapeHtml(node.text) + "</mi>";
      case "text":
        return "<mtext>" + escapeHtml(node.text) + "</mtext>";
      case "styled":
        return '<mstyle mathvariant="bold">' + wrap(node.body) + "</mstyle>";
      case "space":
        return '<mspace width="' + node.width + '"/>';
      case "frac": {
        var attrs = node.noLine ? ' linethickness="0"' : "";
        var frac = "<mfrac" + attrs + ">" + wrap(node.num) + wrap(node.den) + "</mfrac>";
        if (!node.open) return frac;
        return '<mrow><mo fence="true" stretchy="true">' + node.open + "</mo>" + frac +
          '<mo fence="true" stretchy="true">' + node.close + "</mo></mrow>";
      }
      case "sqrt":
        if (!node.index) return "<msqrt>" + wrap(node.body) + "</msqrt>";
        return "<mroot>" + wrap(node.body) + wrap(node.index) + "</mroot>";
      case "fenced":
        return "<mrow>" +
          (node.open ? '<mo fence="true" stretchy="true">' + escapeHtml(node.open) + "</mo>" : "") +
          renderNode(node.body) +
          (node.close ? '<mo fence="true" stretchy="true">' + escapeHtml(node.close) + "</mo>" : "") +
          "</mrow>";
      case "accent": {
        var below = node.position === "under";
        var tag = below ? "munder" : "mover";
        return "<" + tag + ' accent="true">' + wrap(node.body) + "<mo>" + escapeHtml(node.mark) + "</mo></" + tag + ">";
      }
      case "cases":
        return '<mrow><mo fence="true" stretchy="true">{</mo>' + renderTable(node.rows) + "</mrow>";
      case "matrix": {
        var table = renderTable(node.rows);
        if (!node.open) return table;
        return "<mrow>" + '<mo fence="true" stretchy="true">' + escapeHtml(node.open) + "</mo>" + table +
          '<mo fence="true" stretchy="true">' + escapeHtml(node.close) + "</mo></mrow>";
      }
      case "script": {
        var base = wrap(node.base);
        var underOver = isBigOp(node.base);
        if (node.sub && node.sup) {
          var both = underOver ? "munderover" : "msubsup";
          return "<" + both + ">" + base + wrap(node.sub) + wrap(node.sup) + "</" + both + ">";
        }
        if (node.sub) {
          var only = underOver ? "munder" : "msub";
          return "<" + only + ">" + base + wrap(node.sub) + "</" + only + ">";
        }
        var over = underOver ? "mover" : "msup";
        return "<" + over + ">" + base + wrap(node.sup) + "</" + over + ">";
      }
      default:
        return "";
    }
  }

  /* 转不了就返回 null，调用方退回原始 LaTeX，绝不吞公式。 */
  function renderMath(tex, display) {
    var body;
    try {
      body = renderNode(parseLatex(tex));
    } catch (error) {
      return null;
    }
    if (!body || body === "<mrow></mrow>") return null;
    return '<math xmlns="' + MATHML_NS + '" display="' + (display ? "block" : "inline") + '">' + body + "</math>";
  }

  /* ================= 3. 纯文本版（复制失败时的退路） ================= */

  function cleanText(markdown) {
    var text = String(markdown == null ? "" : markdown).replace(/\r\n?/g, "\n");
    var store = [];
    var protect = function (piece) {
      store.push(piece);
      return "\u0000" + (store.length - 1) + "\u0000";
    };
    text = text.replace(/\$\$[\s\S]+?\$\$/g, protect);
    text = text.replace(/\$[^$\n]+?\$/g, protect);
    text = text.replace(/\\\([\s\S]*?\\\)/g, protect);
    text = text.replace(/\\\[[\s\S]*?\\\]/g, protect);

    text = text.replace(/^\s*```.*$/gm, "");
    text = text.replace(/^\s*(-{3,}|\*{3,}|_{3,})\s*$/gm, "");
    text = text.replace(/[\u200B-\u200D\uFEFF]/g, "");
    text = text.replace(/^\s*(?:latex|tex|math)\s*$/gim, "");

    text = text.replace(/\*\*([^\n]+?)\*\*/g, "$1");
    text = text.replace(/__([^\n]+?)__/g, "$1");
    text = text.replace(/\*([^*\n]+?)\*/g, "$1");
    text = text.replace(/(^|[^_\w])_([^_\n]+?)_/g, "$1$2");
    text = text.replace(/~~([^~\n]+?)~~/g, "$1");
    text = text.replace(/`([^`\n]+?)`/g, "$1");
    text = text.replace(/^#{1,6}\s+(.*)$/gm, "$1");
    text = text.replace(/^\s*[-*+]\s+(.*)$/gm, "$1");
    text = text.replace(/^\s*\d{1,3}[.)]\s+(.*)$/gm, "$1");
    text = text.replace(/!\[([^\]]*?)\]\([^)]*?\)/g, "$1");
    text = text.replace(/\[([^\]]+?)\]\([^)]*?\)/g, "$1");
    text = text.replace(/^\s*>\s?/gm, "");
    text = text.replace(/^\s*\|?[\s:|-]+\|\s*$/gm, "");
    text = text.replace(/^\s*(.+?)\s*\|\s*(.*?)\s*$/gm, function (match, first, rest) {
      if (match.indexOf("|") === -1) return match;
      return (first + "  " + rest).replace(/\s*\|\s*/g, "  ").trim();
    });
    text = text.replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, "$1");
    text = text.replace(/\n{3,}/g, "\n\n");

    text = text.replace(/\u0000(\d+)\u0000/g, function (match, index) {
      var piece = store[Number(index)];
      piece = piece.replace(/^\\\(([\s\S]*?)\\\)$/, "$$$1$$");
      piece = piece.replace(/^\\\[([\s\S]*?)\\\]$/, function (m, inner) { return "$$" + inner + "$$"; });
      return piece;
    });
    return text.replace(/^\s+|\s+$/g, "");
  }

  /* ================= 4. Markdown → HTML（给 Word 的结构） ================= */

  var TABLE_SEPARATOR = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)+\|?\s*$/;
  var BLOCK_START = /^\s*(?:#{1,6}\s|>|\||```|~~~|\$\$|[-*+]\s|\d{1,3}[.)]\s|(?:-\s*){3,}$|(?:\*\s*){3,}$)/;

  function mathOrLatex(tex, display, options) {
    var clean = String(tex).trim();
    if (!clean) return "";
    if (options.math !== "latex") {
      var mathml = renderMath(clean, display);
      if (mathml) return mathml;
    }
    return escapeHtml(display ? "$$" + clean + "$$" : "$" + clean + "$");
  }

  function renderInline(text, options) {
    var store = [];
    var place = function (html) {
      store.push(html);
      return "\u0001" + (store.length - 1) + "\u0001";
    };
    var source = String(text == null ? "" : text);
    source = source.replace(/\$\$([\s\S]+?)\$\$/g, function (match, tex) {
      return place(mathOrLatex(tex, true, options));
    });
    source = source.replace(/\$([^$\n]+?)\$/g, function (match, tex) {
      return place(mathOrLatex(tex, false, options));
    });
    source = source.replace(/\\\(([\s\S]*?)\\\)/g, function (match, tex) {
      return place(mathOrLatex(tex, false, options));
    });
    source = source.replace(/\\\[([\s\S]*?)\\\]/g, function (match, tex) {
      return place(mathOrLatex(tex, true, options));
    });
    source = source.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
    source = source.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    source = source.replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, "$1");
    source = escapeHtml(source);
    source = source.replace(/`([^`]+?)`/g, "<code>$1</code>");
    source = source.replace(/\*\*([^\n]+?)\*\*/g, "<strong>$1</strong>");
    source = source.replace(/__([^\n]+?)__/g, "<strong>$1</strong>");
    source = source.replace(/(^|[^*\w])\*([^*\n]+?)\*/g, "$1<em>$2</em>");
    source = source.replace(/(^|[^_\w])_([^_\n]+?)_/g, "$1<em>$2</em>");
    source = source.replace(/~~([^\n]+?)~~/g, "<del>$1</del>");
    return source.replace(/\u0001(\d+)\u0001/g, function (match, index) {
      return store[Number(index)];
    });
  }

  var TABLE_CELL_STYLE = ' style="border:1px solid #999595;padding:4px 8px;"';

  function splitRow(line) {
    var trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map(function (cell) { return cell.trim(); });
  }

  function renderTableBlock(lines, options) {
    var head = splitRow(lines[0]);
    var body = lines.slice(2);
    var html = "<table style=\"border-collapse:collapse;\"><thead><tr>";
    for (var h = 0; h < head.length; h++) {
      html += "<td" + TABLE_CELL_STYLE + "><strong>" + renderInline(head[h], options) + "</strong></td>";
    }
    html += "</tr></thead><tbody>";
    for (var r = 0; r < body.length; r++) {
      if (!body[r].trim()) continue;
      var cells = splitRow(body[r]);
      html += "<tr>";
      for (var c = 0; c < cells.length; c++) html += "<td" + TABLE_CELL_STYLE + ">" + renderInline(cells[c], options) + "</td>";
      html += "</tr>";
    }
    return html + "</tbody></table><p></p>";
  }

  function renderListBlock(lines, start, options) {
    var items = [];
    var index = start;
    while (index < lines.length) {
      var match = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(lines[index]);
      if (match) {
        items.push({
          indent: match[1].replace(/\t/g, "  ").length,
          ordered: /\d/.test(match[2]),
          text: match[3]
        });
        index++;
        continue;
      }
      if (!lines[index].trim()) break;
      /* 续行：缩进比列表项深的算上一项的一部分 */
      if (/^\s{2,}\S/.test(lines[index]) && items.length) {
        items[items.length - 1].text += " " + lines[index].trim();
        index++;
        continue;
      }
      break;
    }

    var html = "";
    var stack = [];
    var pendingItem = false;
    var closeList = function () {
      if (pendingItem) {
        html += "</li>";
        pendingItem = false;
      }
      var top = stack.pop();
      html += top.ordered ? "</ol>" : "</ul>";
    };
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      while (stack.length && item.indent < stack[stack.length - 1].indent) closeList();
      if (!stack.length) {
        stack.push({ indent: item.indent, ordered: item.ordered });
        html += item.ordered ? "<ol>" : "<ul>";
      } else if (item.indent > stack[stack.length - 1].indent) {
        if (pendingItem) {
          html += "</li>";
          pendingItem = false;
        }
        stack.push({ indent: item.indent, ordered: item.ordered });
        html += item.ordered ? "<ol>" : "<ul>";
      } else if (item.ordered !== stack[stack.length - 1].ordered) {
        closeList();
        stack.push({ indent: item.indent, ordered: item.ordered });
        html += item.ordered ? "<ol>" : "<ul>";
      } else if (pendingItem) {
        html += "</li>";
        pendingItem = false;
      }
      html += "<li>" + renderInline(item.text, options);
      pendingItem = true;
    }
    while (stack.length) closeList();
    return { html: html, next: index };
  }

  function renderHtml(markdown, options) {
    var opts = { structure: true, math: "mathml" };
    if (options) {
      if (options.structure !== undefined) opts.structure = !!options.structure;
      if (options.math) opts.math = options.math;
    }
    var lines = String(markdown == null ? "" : markdown).replace(/\r\n?/g, "\n").split("\n");
    var out = [];
    var index = 0;

    while (index < lines.length) {
      var line = lines[index];
      var trimmed = line.trim();
      if (!trimmed) {
        index++;
        continue;
      }

      var fence = /^\s*(```+|~~~+)/.exec(line);
      if (fence) {
        var mark = fence[1].charAt(0);
        var closer = new RegExp("^\\s*" + mark + "{3,}\\s*$");
        var code = [];
        index++;
        while (index < lines.length && !closer.test(lines[index])) {
          code.push(lines[index]);
          index++;
        }
        index++;
        out.push('<pre style="font-family:Consolas,\'Courier New\',monospace;font-size:12px;' +
          'background:#f4f4f4;border:1px solid #dddddd;padding:8px;">' + escapeHtml(code.join("\n")) + "</pre>");
        continue;
      }

      if (trimmed.indexOf("$$") === 0) {
        var tex = trimmed.slice(2);
        index++;
        if (tex.length >= 2 && tex.slice(-2) === "$$") {
          tex = tex.slice(0, -2);
        } else {
          while (index < lines.length) {
            var next = lines[index];
            index++;
            if (/\$\$\s*$/.test(next)) {
              tex += "\n" + next.replace(/\$\$\s*$/, "");
              break;
            }
            tex += "\n" + next;
          }
        }
        out.push('<div style="text-align:center;margin:10px 0;">' + mathOrLatex(tex, true, opts) + "</div>");
        continue;
      }

      var heading = /^(#{1,6})\s+(.*?)\s*#*$/.exec(trimmed);
      if (heading) {
        var level = heading[1].length;
        var content = renderInline(heading[2], opts);
        out.push(opts.structure ? "<h" + level + ">" + content + "</h" + level + ">" : "<p>" + content + "</p>");
        index++;
        continue;
      }

      if (/^\s*(?:-\s*){3,}$/.test(line) || /^\s*(?:\*\s*){3,}$/.test(line) || /^\s*(?:_\s*){3,}$/.test(line)) {
        index++;
        continue;
      }

      if (/^\s*>/.test(line)) {
        var quoted = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) {
          quoted.push(lines[index].replace(/^\s*>\s?/, ""));
          index++;
        }
        out.push('<blockquote style="border-left:3px solid #c8c8c8;margin:8px 0;padding-left:10px;color:#444444;">' +
          renderHtml(quoted.join("\n"), opts) + "</blockquote>");
        continue;
      }

      if (trimmed.charAt(0) === "|" && TABLE_SEPARATOR.test(lines[index + 1] || "")) {
        var tableLines = [lines[index], lines[index + 1]];
        index += 2;
        while (index < lines.length && lines[index].trim().charAt(0) === "|") {
          tableLines.push(lines[index]);
          index++;
        }
        out.push(renderTableBlock(tableLines, opts));
        continue;
      }

      if (opts.structure && /^\s*([-*+]|\d{1,3}[.)])\s+/.test(line)) {
        var list = renderListBlock(lines, index, opts);
        out.push(list.html);
        index = list.next;
        continue;
      }

      var paragraph = [line];
      index++;
      while (index < lines.length && lines[index].trim() && !BLOCK_START.test(lines[index])) {
        paragraph.push(lines[index]);
        index++;
      }
      var paraHtml = paragraph.map(function (piece) { return renderInline(piece, opts); }).join("<br>");
      out.push("<p>" + paraHtml + "</p>");
    }

    return out.join("\n");
  }

  var SAMPLE = [
    "## 一、一元二次方程的解法",
    "",
    "**配方法**：把 $ax^2+bx+c=0$ 化成 $\\left(x+\\dfrac{b}{2a}\\right)^2=\\dfrac{b^2-4ac}{4a^2}$，再直接开平方。",
    "",
    "判别式 $\\Delta=b^2-4ac$ 决定根的个数：",
    "",
    "- $\\Delta>0$：两个不相等的实数根",
    "- $\\Delta=0$：两个相等的实数根",
    "- $\\Delta<0$：没有实数根",
    "",
    "$$x=\\dfrac{-b\\pm\\sqrt{b^2-4ac}}{2a}$$",
    "",
    "| 判别式 | 根的情况 |",
    "| --- | --- |",
    "| $\\Delta>0$ | 两个不等实根 |",
    "| $\\Delta=0$ | 两个相等实根 |"
  ].join("\n");

  global.ChalkleeMd = Object.freeze({
    normalizeAI: normalizeAI,
    fixFracBraces: fixFracBraces,
    cleanText: cleanText,
    renderHtml: renderHtml,
    renderInline: renderInline,
    renderMath: renderMath,
    escapeHtml: escapeHtml,
    sample: SAMPLE
  });
})(typeof window !== "undefined" ? window : globalThis);
