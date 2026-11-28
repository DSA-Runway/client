// Static complexity estimator (LeetCode-style hints, heuristic).

export function estimateComplexity(code: string): { time: string; space: string; hints: string[] } {
  const src = code.replace(/\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""');
  const hints: string[] = [];

  // max loop nesting via indentation (works for formatted C-like + Python)
  const stack: number[] = [];
  let nesting = 0;
  for (const raw of src.split("\n")) {
    const line = raw.replace(/\t/g, "    ");
    const t = line.trim();
    if (!t) continue;
    const indent = line.length - line.trimStart().length;
    while (stack.length && indent <= stack[stack.length - 1]) stack.pop();
    if (/(^|[^\w])(for|while)\s*[({ :]/.test(t)) {
      stack.push(indent);
      nesting = Math.max(nesting, stack.length);
    }
  }

  // recursion: a function calling itself *within its own body*
  let recursion = false;
  // Python — body = indented block under def
  const lines = src.split("\n");
  for (let i = 0; i < lines.length && !recursion; i++) {
    const m = lines[i].match(/^(\s*)def\s+([A-Za-z_]\w*)/);
    if (!m) continue;
    const indent = m[1].replace(/\t/g, "    ").length;
    const callRe = new RegExp(`\\b${m[2]}\\s*\\(`);
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j].replace(/\t/g, "    ");
      if (l.trim() && l.search(/\S/) <= indent) break;
      if (callRe.test(l)) { recursion = true; break; }
    }
  }
  // C-like / Java / JS — body = brace-matched block after the signature
  if (!recursion) {
    const defRe = /(?:int|long|void|bool|double|float|auto|static|public|private|function)[\w<>,\s*&]*?\s([A-Za-z_]\w*)\s*\([^;{}]*\)\s*\{/g;
    let dm: RegExpExecArray | null;
    while (!recursion && (dm = defRe.exec(src))) {
      const name = dm[1];
      if (name === "main") continue;
      let depth = 1, k = defRe.lastIndex;
      while (k < src.length && depth > 0) {
        if (src[k] === "{") depth++;
        else if (src[k] === "}") depth--;
        k++;
      }
      if (new RegExp(`\\b${name}\\s*\\(`).test(src.slice(defRe.lastIndex, k))) recursion = true;
    }
  }

  const usesSort = /\bsort\s*\(|\bsorted\s*\(|\.sort\s*\(/.test(src);
  const halving = /\/=?\s*2\b|>>=?\s*1\b|\/\/\s*2\b/.test(src);
  const allocatesLinear = /\bvector\s*<|\bnew\s+\w+\[|\blist\(|\bdict\(|\bset\(|= \[\]|= \{\}|new Array|ArrayDeque|ArrayList|HashMap|new Map|new Set/.test(src);

  let time: string;
  if (recursion) { time = "O(2ⁿ) worst-case"; hints.push("Recursion detected — actual bound depends on the recurrence"); }
  else if (nesting >= 3) time = "O(n³)";
  else if (nesting === 2) time = "O(n²)";
  else if (usesSort) { time = "O(n log n)"; hints.push("Sorting call dominates"); }
  else if (nesting === 1 && halving) { time = "O(log n)"; hints.push("Halving loop — logarithmic search"); }
  else if (nesting === 1) time = "O(n)";
  else time = "O(1)";
  if (nesting >= 2) hints.push(`${nesting} nested loops`);

  let space = "O(1)";
  if (allocatesLinear) { space = "O(n)"; hints.push("Linear auxiliary storage allocated"); }
  if (recursion) { space = space === "O(n)" ? "O(n)" : "O(n) stack"; hints.push("Recursive call stack"); }

  return { time, space, hints };
}
