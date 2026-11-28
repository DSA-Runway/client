// Wandbox cloud execution for the playground.
import { LANGS, langById, type LastRun, type PlayFile, type TermLine } from "./data";

const TIMEOUT_MS = 60_000;
/** AbortSignal that fires after `ms` (AbortSignal.timeout where available). */
const timeoutSignal = (ms: number): AbortSignal | undefined =>
  typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(ms) : undefined;

/** Thrown when Wandbox doesn't answer within 60s. */
export class RunTimeoutError extends Error {
  constructor() { super(`timed out after ${TIMEOUT_MS / 1000}s`); this.name = "RunTimeoutError"; }
}
const isTimeout = (e: unknown) => e instanceof DOMException && (e.name === "TimeoutError" || e.name === "AbortError");

// compiler ids are resolved once from Wandbox, then cached for the session
let compilerCache: Record<string, string> | null = null;

async function resolveCompilers(): Promise<Record<string, string>> {
  if (compilerCache) return compilerCache;
  try {
    const res = await fetch("https://wandbox.org/api/list.json", { signal: timeoutSignal(TIMEOUT_MS) });
    const list: { name: string; language: string }[] = await res.json();
    const map: Record<string, string> = {};
    for (const l of LANGS) {
      const c = list.find(r => r.language === l.wb && !r.name.includes("head") && !r.name.includes("2.7"));
      map[l.id] = c?.name ?? l.fallback;
    }
    compilerCache = map;
  } catch {
    compilerCache = Object.fromEntries(LANGS.map(l => [l.id, l.fallback]));
  }
  return compilerCache;
}

export type RunResult = { lines: TermLine[]; lastRun: LastRun; success: boolean };

/** Compiles & runs a file on Wandbox. Throws on network / HTTP failure. */
export async function runOnWandbox(file: PlayFile, stdin: string): Promise<RunResult> {
  const lang = langById(file.lang);
  const compilers = await resolveCompilers();
  const compiler = compilers[lang.id] ?? lang.fallback;
  // Wandbox stores the source as prog.<ext>, so a `public` top-level class can't match its filename
  const source = lang.id === "java" ? file.content.replace(/public\s+(final\s+)?class/, "$1class") : file.content;
  const t0 = performance.now();
  let data: Record<string, unknown>;
  try {
    const res = await fetch("https://wandbox.org/api/compile.json", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ compiler, code: source, stdin }),
      signal: timeoutSignal(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`runner responded ${res.status}`);
    data = await res.json();
  } catch (e) {
    if (isTimeout(e)) throw new RunTimeoutError();
    throw e;
  }
  const ms = Math.round(performance.now() - t0);
  const lines: TermLine[] = [];
  const push = (type: TermLine["type"], text: unknown) =>
    lines.push(...String(text).trimEnd().split("\n").map(t => ({ type, text: t })));
  if (data.compiler_error) push("err", data.compiler_error);
  if (data.program_output) push("out", data.program_output);
  if (data.program_error) push("err", data.program_error);
  if (data.signal) lines.push({ type: "err", text: `terminated by signal: ${data.signal}` });
  const exitCode = Number(data.status || "0");
  const success = exitCode === 0 && !data.signal;
  lines.push({ type: "sys", text: success ? `✓ finished in ${ms}ms · exit code 0` : `✗ exited with code ${data.status || "?"} · ${ms}ms` });
  return {
    lines,
    success,
    lastRun: {
      fileName: file.name,
      langId: lang.id,
      ms,
      exitCode,
      ok: success,
      stdout: String(data.program_output ?? ""),
      errText: [data.compiler_error, data.program_error, data.signal ? `signal: ${data.signal}` : ""].filter(Boolean).join("\n"),
    },
  };
}
