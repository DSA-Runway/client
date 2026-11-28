// Zero-dependency syntax highlighter (VS Code dark / light palettes).
import type { ReactNode } from "react";

export const HL_PALETTE = {
  dark:  { kw: "#c586c0", type: "#569cd6", str: "#ce9178", com: "#6a9955", num: "#b5cea8", fn: "#dcdcaa", cls: "#4ec9b0", def: "#d4d4d4" },
  light: { kw: "#af00db", type: "#0000ff", str: "#a31515", com: "#008000", num: "#098658", fn: "#795e26", cls: "#267f99", def: "#1f2328" },
};

const HL_LANGS: Record<string, { pattern: string; flags: string; kw: Set<string>; type: Set<string> }> = {
  cpp: {
    pattern: String.raw`(?<com>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<pre>#\w+)|(?<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<num>\b\d[\w.]*\b)|(?<id>[A-Za-z_]\w*)`,
    flags: "g",
    kw: new Set(["if", "else", "for", "while", "do", "return", "break", "continue", "switch", "case", "default", "new", "delete", "try", "catch", "throw", "using", "namespace", "template", "typename", "class", "struct", "public", "private", "protected", "const", "static", "constexpr", "inline", "virtual", "override", "operator", "sizeof", "this", "enum", "typedef", "friend", "union", "goto"]),
    type: new Set(["int", "long", "short", "char", "bool", "float", "double", "void", "unsigned", "signed", "auto", "size_t", "true", "false", "nullptr", "vector", "string", "map", "set", "pair", "queue", "stack", "deque", "unordered_map", "unordered_set", "endl", "cout", "cin", "std"]),
  },
  python: {
    pattern: String.raw`(?<com>#[^\n]*)|(?<str>"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<num>\b\d[\w.]*\b)|(?<id>[A-Za-z_]\w*)`,
    flags: "g",
    kw: new Set(["def", "return", "if", "elif", "else", "for", "while", "break", "continue", "import", "from", "as", "class", "try", "except", "finally", "raise", "with", "lambda", "pass", "yield", "global", "nonlocal", "assert", "del", "in", "not", "and", "or", "is", "async", "await"]),
    type: new Set(["True", "False", "None", "self", "int", "str", "float", "list", "dict", "set", "tuple", "bool", "print", "len", "range", "enumerate", "zip", "map", "filter", "sorted", "input", "join", "append"]),
  },
  java: {
    pattern: String.raw`(?<com>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<str>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(?<num>\b\d[\w.]*\b)|(?<id>[A-Za-z_]\w*)`,
    flags: "g",
    kw: new Set(["public", "private", "protected", "class", "interface", "extends", "implements", "static", "final", "void", "new", "return", "if", "else", "for", "while", "do", "break", "continue", "switch", "case", "default", "try", "catch", "finally", "throw", "throws", "import", "package", "this", "super", "abstract", "synchronized", "instanceof", "enum"]),
    type: new Set(["int", "long", "short", "char", "boolean", "float", "double", "byte", "String", "true", "false", "null", "var"]),
  },
  javascript: {
    pattern: "(?<com>\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|(?<str>`(?:[^`\\\\]|\\\\.)*`|\"(?:[^\"\\\\\\n]|\\\\.)*\"|'(?:[^'\\\\\\n]|\\\\.)*')|(?<num>\\b\\d[\\w.]*\\b)|(?<id>[A-Za-z_$][\\w$]*)",
    flags: "g",
    kw: new Set(["const", "let", "var", "function", "return", "if", "else", "for", "while", "do", "break", "continue", "switch", "case", "default", "new", "delete", "try", "catch", "finally", "throw", "class", "extends", "super", "import", "export", "from", "this", "typeof", "instanceof", "in", "of", "async", "await", "yield", "static", "get", "set"]),
    type: new Set(["true", "false", "null", "undefined", "console", "Math", "JSON", "Map", "Set", "Array", "Object", "String", "Number", "Boolean", "Promise", "window", "document"]),
  },
};

export function highlightCode(code: string, langId: string, isDark: boolean): ReactNode[] {
  const P = isDark ? HL_PALETTE.dark : HL_PALETTE.light;
  const cfg = HL_LANGS[langId] ?? HL_LANGS.javascript;
  const rx = new RegExp(cfg.pattern, cfg.flags);
  const out: ReactNode[] = [];
  let last = 0, key = 0;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(code))) {
    if (m.index > last) out.push(<span key={key++}>{code.slice(last, m.index)}</span>);
    const tok = m[0];
    const g = m.groups ?? {};
    let color = P.def;
    if (g.com !== undefined) color = P.com;
    else if (g.pre !== undefined) color = P.kw;
    else if (g.str !== undefined) color = P.str;
    else if (g.num !== undefined) color = P.num;
    else if (g.id !== undefined) {
      if (cfg.kw.has(tok)) color = P.kw;
      else if (cfg.type.has(tok)) color = P.type;
      else {
        let j = rx.lastIndex;
        while (j < code.length && code[j] === " ") j++;
        if (code[j] === "(") color = P.fn;
        else if (/^[A-Z]/.test(tok)) color = P.cls;
      }
    }
    out.push(<span key={key++} style={{ color }}>{tok}</span>);
    last = rx.lastIndex;
  }
  if (last < code.length) out.push(<span key={key++}>{code.slice(last)}</span>);
  return out;
}
