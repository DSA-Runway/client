import type { Doubt } from "@/content/types";

// ─── Sample input → something drawable ───────────────────────────────────────
// sampleInput is free-form JSON per lesson. We only draw what is unambiguous:
// the first small list of primitives (or an "a -> b -> c" chain for linked lists).
export type Sample = { kind: "cells" | "chain"; values: string[]; path: string };

const PREFERRED = ["array", "arr", "nums", "input", "a", "list", "values", "stack", "queue", "s", "str"];
const CHAIN = /^\s*[^\s>-]+(\s*->\s*[^\s>-]+)+\s*$/;

function isPrimList(v: unknown): v is (number | string)[] {
  return Array.isArray(v) && v.length >= 2 && v.length <= 14 &&
    v.every(x => typeof x === "number" || (typeof x === "string" && x.length <= 6));
}

export function extractSample(json: string, preferChain: boolean): Sample | null {
  let root: unknown;
  try { root = JSON.parse(json); } catch { return null; }
  const queue: [unknown, string][] = [[root, ""]];
  let firstList: Sample | null = null;
  let firstChain: Sample | null = null;
  let seen = 0;
  while (queue.length && seen < 400) {
    const [node, path] = queue.shift()!;
    seen++;
    if (node && typeof node === "object" && !Array.isArray(node)) {
      const entries = Object.entries(node as Record<string, unknown>);
      entries.sort(([a], [b]) => {
        const ia = PREFERRED.indexOf(a), ib = PREFERRED.indexOf(b);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      for (const [k, v] of entries) {
        const p = path ? `${path}.${k}` : k;
        if (!firstList && isPrimList(v)) firstList = { kind: "cells", values: v.map(String), path: p };
        if (!firstChain && typeof v === "string" && CHAIN.test(v)) {
          const values = v.split("->").map(x => x.trim()).filter(x => x && x !== "null");
          if (values.length >= 2 && values.length <= 12) firstChain = { kind: "chain", values, path: p };
        }
        if (v && typeof v === "object") queue.push([v, p]);
      }
    } else if (Array.isArray(node)) {
      if (!firstList && isPrimList(node)) firstList = { kind: "cells", values: node.map(String), path: path || "input" };
      node.slice(0, 6).forEach((v, i) => { if (v && typeof v === "object") queue.push([v, `${path}[${i}]`]); });
    }
    if (firstList && firstChain) break;
  }
  return preferChain ? firstChain ?? firstList : firstList ?? firstChain;
}

// ─── Doubt matching (authored commonDoubts only) ─────────────────────────────
const STOP = new Set("the a an and or of to in is it be why what how does do i if we you this that for on with not can when are was my me at by as from so then than there".split(" "));
const tokens = (s: string) => s.toLowerCase().replace(/[^a-z0-9+\-<>=\[\]\s]/g, " ").split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));

/** The authored doubt that best answers `q`: an exact question first, else the best keyword overlap, else null. */
export function matchDoubt(doubts: Doubt[], q: string): { doubt: Doubt; exact: boolean } | null {
  const exact = doubts.find(d => d.question.trim().toLowerCase() === q.trim().toLowerCase());
  if (exact) return { doubt: exact, exact: true };
  const qt = new Set(tokens(q));
  let best = -1, score = 0;
  doubts.forEach((d, i) => {
    const inQ = tokens(d.question).filter(t => qt.has(t)).length;
    const inA = new Set(tokens(d.answer).filter(t => qt.has(t))).size;
    const s = inQ * 2 + inA;
    if (inQ > 0 && s > score) { score = s; best = i; }
  });
  return best >= 0 && score >= 2 ? { doubt: doubts[best], exact: false } : null;
}
