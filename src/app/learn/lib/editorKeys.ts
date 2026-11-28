// VS Code-style editing for the playground textarea:
// Tab / Shift+Tab, Ctrl/Cmd+Enter run, auto-indent, auto-close pairs,
// type-over of closers, smart backspace.

export type KeyEdit = { value: string; start: number; end: number };
export type KeyInput = { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean };

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
const CLOSERS = new Set([")", "]", "}"]);

/**
 * Returns the edit to apply, "run" for Ctrl/Cmd+Enter, "noop" when the key was
 * handled without a change (caller should still preventDefault), or null when
 * the browser should handle the key normally.
 */
export function computeEditorKey(e: KeyInput, val: string, s: number, en: number): KeyEdit | "run" | "noop" | null {
  const edit = (value: string, start: number, end?: number): KeyEdit => ({ value, start, end: end ?? start });

  if (e.key === "Tab") {
    if (e.shiftKey) {
      // outdent the current line by one level
      const lineStart = val.lastIndexOf("\n", s - 1) + 1;
      const m = val.slice(lineStart).match(/^ {1,4}/);
      if (m) return edit(val.slice(0, lineStart) + val.slice(lineStart + m[0].length), Math.max(lineStart, s - m[0].length));
      return "noop";
    }
    return edit(val.slice(0, s) + "    " + val.slice(en), s + 4);
  }

  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") return "run";

  if (e.key === "Enter") {
    // auto-indent: carry the current line's indentation; indent deeper after { ( [ :
    const before = val.slice(0, s), after = val.slice(en);
    const line = before.slice(before.lastIndexOf("\n") + 1);
    const baseIndent = (line.match(/^[ \t]*/) ?? [""])[0];
    const opensBlock = /[{([]\s*$|:\s*$/.test(line);
    let insert = "\n" + baseIndent + (opensBlock ? "    " : "");
    let caret = s + insert.length;
    // Enter between an open bracket and its closer → closer drops to its own line
    if (/[{([]\s*$/.test(line) && /^[})\]]/.test(after)) {
      insert = "\n" + baseIndent + "    \n" + baseIndent;
      caret = s + 1 + baseIndent.length + 4;
    }
    return edit(before + insert + after, caret);
  }

  if (e.key === "Backspace" && s === en && s > 0 && !e.ctrlKey && !e.metaKey) {
    const prev = val[s - 1];
    // deleting an opener with its empty closer right after → remove both
    if (PAIRS[prev] && val[s] === PAIRS[prev]) return edit(val.slice(0, s - 1) + val.slice(s + 1), s - 1);
    // cursor in leading whitespace → remove a whole indent level at once
    const lineStart = val.lastIndexOf("\n", s - 1) + 1;
    const before = val.slice(lineStart, s);
    if (/^ +$/.test(before)) {
      const remove = before.length % 4 || 4;
      return edit(val.slice(0, s - remove) + val.slice(s), s - remove);
    }
    return null;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return null;

  // typing a closer that's already next → just step over it
  if (CLOSERS.has(e.key) && s === en && val[s] === e.key) return edit(val, s + 1);

  // auto-close pairs; wraps the selection if there is one
  if (PAIRS[e.key]) {
    const close = PAIRS[e.key];
    // symmetric quotes: step over instead of doubling
    if (s === en && close === e.key && val[s] === e.key) return edit(val, s + 1);
    const sel = val.slice(s, en);
    return edit(val.slice(0, s) + e.key + sel + close + val.slice(en), s + 1, s + 1 + sel.length);
  }

  return null;
}
