import { useCallback, useEffect, useReducer, useSyncExternalStore } from "react";

export type PlayerState = {
  /** Identifies the frames this state belongs to (tab, algorithm and data). */
  key: string;
  index: number;
  playing: boolean;
};

export type PlayerAction = {
  type: "run" | "pause" | "step" | "tick" | "reset";
  key: string;
  /** Index of the last frame. */
  last: number;
};

const fresh = (key: string): PlayerState => ({ key, index: 0, playing: false });

export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  const { key, last } = action;
  // New frames (another tab, algorithm or data) start stopped at frame 0, which
  // also makes a tick from a timer that outlived its frames harmless.
  const s = state.key === key ? state : fresh(key);
  switch (action.type) {
    case "run": {
      if (last < 1) return s;
      // Run from the end replays; either way the first move shows at once.
      const index = (s.index >= last ? 0 : s.index) + 1;
      return { key, index, playing: index < last };
    }
    case "tick": {
      if (!s.playing) return s;
      const index = Math.min(s.index + 1, last);
      return { key, index, playing: index < last };
    }
    case "step":
      return { key, index: Math.min(s.index + 1, last), playing: false };
    case "pause":
      return s.playing ? { ...s, playing: false } : s;
    case "reset":
      return fresh(key);
  }
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/**
 * Moves an index through `count` frames. `key` names the frames: when it
 * changes the player is back at frame 0 and stopped, without an effect.
 * The timer stops at the last frame, waits while the tab is hidden and is
 * cleared on unmount.
 */
export function usePlayer(count: number, key: string, intervalMs: number) {
  const [raw, dispatch] = useReducer(playerReducer, key, fresh);
  const state = raw.key === key ? raw : fresh(key);
  const last = Math.max(0, count - 1);

  const hidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => false);
  const ticking = state.playing && !hidden;

  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => dispatch({ type: "tick", key, last }), intervalMs);
    return () => window.clearInterval(id);
  }, [ticking, key, last, intervalMs]);

  const send = useCallback((type: PlayerAction["type"]) => dispatch({ type, key, last }), [key, last]);

  return {
    index: Math.min(state.index, last),
    last,
    playing: state.playing,
    run: useCallback(() => send("run"), [send]),
    pause: useCallback(() => send("pause"), [send]),
    step: useCallback(() => send("step"), [send]),
    reset: useCallback(() => send("reset"), [send]),
  };
}
