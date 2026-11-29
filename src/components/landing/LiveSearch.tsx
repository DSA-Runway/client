"use client";

import { useEffect, useState } from "react";
import { useStageClock } from "./useStageClock";

const NUMS = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91];
/** Searched one after another: two hits, a hit at the edge, and a miss. */
const TARGETS = [23, 72, 5, 40];
const CODE = [
  "def binary_search(nums, target):",
  "    low, high = 0, len(nums) - 1",
  "    while low <= high:",
  "        mid = (low + high) // 2",
  "        if nums[mid] == target: return mid",
  "        if nums[mid] < target:",
  "            low = mid + 1",
  "        else:",
  "            high = mid - 1",
  "    return -1",
];
const STEP_MS = 1500;

type Frame = {
  target: number;
  comparisons: number;
  low: number;
  high: number;
  /** -1 while no cell is being compared */
  mid: number;
  /** 1-based line of CODE doing the work */
  line: number;
  msg: string;
  found?: boolean;
  /** The last frame of a search: it stays up for two beats before the next target starts. */
  end?: boolean;
};

/** Runs the real algorithm for every target and records each step as a frame. */
function buildTimeline(): Frame[] {
  const out: Frame[] = [];
  for (const target of TARGETS) {
    let low = 0, high = NUMS.length - 1, comparisons = 0;
    const push = (f: Omit<Frame, "target" | "comparisons" | "low" | "high">) => out.push({ target, comparisons, low, high, ...f });
    push({ mid: -1, line: 2, msg: `Search space is the whole runway: index ${low} to ${high}.` });
    let hit = false;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const at = NUMS[mid];
      comparisons++;
      push({ mid, line: 4, msg: `mid = (${low} + ${high}) // 2 = ${mid}. nums[${mid}] is ${at}.` });
      if (at === target) {
        push({ mid, line: 5, found: true, end: true, msg: `${at} is the target. Found at index ${mid} after ${comparisons} comparison${comparisons > 1 ? "s" : ""}.` });
        hit = true;
        break;
      }
      if (at < target) {
        low = mid + 1;
        push({ mid: -1, line: 7, msg: `${at} < ${target}, so everything up to index ${mid} is out. low = ${low}.` });
      } else {
        high = mid - 1;
        push({ mid: -1, line: 9, msg: `${at} > ${target}, so everything from index ${mid} is out. high = ${high}.` });
      }
    }
    if (!hit) push({ mid: -1, line: 10, end: true, msg: `low passed high. ${target} is not on this runway, return -1.` });
  }
  return out;
}
const TIMELINE = buildTimeline();

const THRESHOLD: React.CSSProperties = {
  width: 30, height: 58, marginTop: 32, flex: "none",
  background: "repeating-linear-gradient(0deg,#eef0ea 0 5px,transparent 5px 10px)",
};

function describe(f: Frame) {
  const range = f.low <= f.high ? `low is index ${f.low}, high is index ${f.high}` : "the search space is empty";
  const mid = f.mid >= 0 ? `, mid is index ${f.mid} holding ${NUMS[f.mid]}` : "";
  return `Sorted array ${NUMS.join(", ")}. Looking for ${f.target}: ${range}${mid}.`;
}

/**
 * The live binary search in the "A runway is just a sorted array" card: the
 * array as a runway, the low / mid / high markers, the line of code that is
 * running, and Pause / Step.
 */
export default function LiveSearch() {
  const { ref, reduced, awake } = useStageClock<HTMLDivElement>();
  const [index, setIndex] = useState(0);
  // null until the visitor presses Pause, Play or Step. Until then the search
  // plays by itself, unless they asked for reduced motion: then it waits for them.
  const [choice, setChoice] = useState<"paused" | "playing" | null>(null);
  const paused = choice ? choice === "paused" : reduced;
  const frame = TIMELINE[index];

  useEffect(() => {
    if (paused || !awake) return;
    const id = window.setTimeout(() => setIndex(i => (i + 1) % TIMELINE.length), frame.end ? STEP_MS * 2 : STEP_MS);
    return () => window.clearTimeout(id);
  }, [paused, awake, index, frame.end]);

  const step = () => {
    setChoice("paused");
    setIndex(i => (i + 1) % TIMELINE.length);
  };

  const hot = frame.found ? "#45d18f" : "#f59e0b";
  const glow = frame.found ? "rgba(69,209,143,.6)" : "rgba(245,158,11,.6)";

  return (
    <div ref={ref} className="tar ld-search" data-theme="dark">
      <div className="m ld-search-bar">
        <span><span style={{ color: "#f59e0b" }}>Runway 09/27</span> · binary_search(nums, target = <b>{frame.target}</b>)</span>
        <span className="mut">comparisons {frame.comparisons} · live, not a video</span>
      </div>
      <div className="ld-search-cols">
        <div className="ld-search-main">
          {/* Only the runway scrolls sideways on a phone; the message and the buttons stay put. */}
          <div className="ld-stage-scroll" tabIndex={0} role="group" aria-label="The array, drawn as a runway">
            <div className="ld-stage" role="img" aria-label={describe(frame)}>
              <div aria-hidden="true" className="ld-centre-line" />
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start", position: "relative" }}>
                <div aria-hidden="true" style={THRESHOLD} />
                <div style={{ flex: 1, display: "grid", gridTemplateColumns: `repeat(${NUMS.length},minmax(0,1fr))`, gap: 8 }}>
                  {NUMS.map((value, k) => {
                    const inRange = k >= frame.low && k <= frame.high;
                    const isMid = k === frame.mid;
                    const marks = [k === frame.low && "low", isMid && "mid", k === frame.high && "high"].filter(Boolean);
                    return (
                      <div key={value} style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
                        <span className="m mv ld-mark" style={{ background: isMid ? "#f59e0b" : "#86a8ff", opacity: marks.length ? 1 : 0 }}>
                          {marks.join(" · ") || "·"}
                        </span>
                        <div
                          className="m mv ld-cell"
                          style={{
                            borderColor: isMid ? hot : inRange ? "#eef0ea" : "#474c53",
                            background: isMid ? hot : "#101214",
                            color: isMid ? "#131517" : "#eef0ea",
                            opacity: inRange ? 1 : 0.3,
                            transform: isMid ? "translateY(-6px)" : "none",
                            boxShadow: isMid ? `0 0 34px ${glow}` : "none",
                          }}
                        >
                          {value}
                        </div>
                        <span className="m mut" style={{ fontSize: 11 }}>{k}</span>
                      </div>
                    );
                  })}
                </div>
                <div aria-hidden="true" style={THRESHOLD} />
              </div>
            </div>
          </div>
          <div className="ld-search-foot">
            {/* Announced only while paused: a step the visitor asked for, not every beat of the loop. */}
            <p className="m ld-search-msg" aria-live={paused ? "polite" : "off"}>
              <span aria-hidden="true" style={{ color: "#f59e0b" }}>▸</span> {frame.msg}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <button type="button" className="alt sm" style={{ minWidth: 76 }} onClick={() => setChoice(paused ? "playing" : "paused")}>
                {paused ? "Play" : "Pause"}
              </button>
              <button type="button" className="alt sm" onClick={step}>Step</button>
              <span className="lab">index = distance down the runway</span>
            </div>
          </div>
        </div>
        <div className="ld-code" tabIndex={0} role="group" aria-label="Python source of binary_search">
          <div>
            {CODE.map((text, i) => {
              const on = i + 1 === frame.line;
              return (
                <div key={i} className="m mv ld-code-line" aria-current={on ? "step" : undefined} style={{ background: on ? "#f59e0b" : "transparent", color: on ? "#131517" : "#d8dbd4" }}>
                  <span aria-hidden="true" style={{ opacity: 0.55 }}>{String(i + 1).padStart(2, " ")}</span>
                  <span>{text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
