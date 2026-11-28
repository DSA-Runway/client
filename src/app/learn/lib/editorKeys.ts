// VS Code-style editing for the playground textarea:
// Tab / Shift+Tab (single line or every selected line), Ctrl/Cmd+Enter run,
// auto-indent, auto-close pairs, type-over of closers, smart backspace.
//
// Edits are returned as a *range replacement* so the caller can apply them with
// execCommand("insertText") / setRangeText and keep the browser's native undo stack.

export type KeyEdit =
  | { type: "edit"; from: number; to: number; text: string; selStart: number; selEnd: number }
  | { type: "move"; selStart: number; selEnd: number };
export type KeyInput = { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean };

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
const CLOSERS = new Set([")", "]", "}"]);

const edit = (from: number, to: number, text: string, selStart: number, selEnd = selStart): KeyEdit =>
  ({ type: "edit", from, to, text, selStart, selEnd });
const move = (selStart: number, selEnd = selStart): KeyEdit => ({ type: "move", selStart, selEnd });

/** Indent / outdent every line touched by the selection [s, en). */
function blockIndent(val: string, s: number, en: number, outdent: boolean): KeyEdit | "noop" {
  const from = val.lastIndexOf("\n", s - 1) + 1;
  // a selection ending right after a newline doesn't include the next line
  const to = en > s && val[en - 1] === "\n" ? en - 1 : en;
  const lines = val.slice(from, to).split("\n");
  const next = lines.map(l => (outdent ? l.replace(/^ {1,4}/, "") : (l.length ? "    " + l : l)));
  const text = next.join("\n");
  if (text === val.slice(from, to)) return "noop";
  return edit(from, to, text, from, from + text.length + (to < en ? 1 : 0));
}

/**
 * Returns the edit to apply, "run" for Ctrl/Cmd+Enter, "noop" when the key was
 * handled without a change (caller should still preventDefault), or null when
 * the browser should handle the key normally.
 */
export function computeEditorKey(e: KeyInput, val: string, s: number, en: number): KeyEdit | "run" | "noop" | null {
  if (e.key === "Tab") {
    if (val.slice(s, en).includes("\n")) return blockIndent(val, s, en, e.shiftKey);
    if (e.shiftKey) {
      // outdent the current line by one level
      const lineStart = val.lastIndexOf("\n", s - 1) + 1;
      const m = val.slice(lineStart).match(/^ {1,4}/);
      if (!m) return "noop";
      return edit(lineStart, lineStart + m[0].length, "", Math.max(lineStart, s - m[0].length), Math.max(lineStart, en - m[0].length));
    }
    return edit(s, en, "    ", s + 4);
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
    return edit(s, en, insert, caret);
  }

  if (e.key === "Backspace" && s === en && s > 0 && !e.ctrlKey && !e.metaKey) {
    const prev = val[s - 1];
    // deleting an opener with its empty closer right after → remove both
    if (PAIRS[prev] && val[s] === PAIRS[prev]) return edit(s - 1, s + 1, "", s - 1);
    // cursor in leading whitespace → remove a whole indent level at once
    const lineStart = val.lastIndexOf("\n", s - 1) + 1;
    const before = val.slice(lineStart, s);
    if (/^ +$/.test(before)) {
      const remove = before.length % 4 || 4;
      return edit(s - remove, s, "", s - remove);
    }
    return null;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return null;

  // typing a closer that's already next → just step over it
  if (CLOSERS.has(e.key) && s === en && val[s] === e.key) return move(s + 1);

  // auto-close pairs; wraps the selection if there is one
  if (PAIRS[e.key]) {
    const close = PAIRS[e.key];
    // symmetric quotes: step over instead of doubling
    if (s === en && close === e.key && val[s] === e.key) return move(s + 1);
    const sel = val.slice(s, en);
    return edit(s, en, e.key + sel + close, s + 1, s + 1 + sel.length);
  }

  return null;
}

/**
 * Apply a range edit to a textarea through the browser's editing pipeline so
 * Ctrl+Z / Ctrl+Shift+Z keep working. The resulting native `input` event drives
 * React's onChange, which syncs state.
 */
export function applyKeyEdit(t: HTMLTextAreaElement, ed: KeyEdit) {
  if (ed.type === "edit") {
    t.setSelectionRange(ed.from, ed.to);
    let ok = false;
    try {
      ok = typeof document.execCommand === "function" &&
        (ed.text ? document.execCommand("insertText", false, ed.text) : document.execCommand("delete", false));
    } catch { ok = false; }
    if (!ok) {
      // fallback (no undo entry in some browsers, but state stays correct)
      t.setRangeText(ed.text, ed.from, ed.to, "end");
      t.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  t.setSelectionRange(ed.selStart, ed.selEnd);
}
