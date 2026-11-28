"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { voiceSocketUrl, type FramePayload, type VoiceEvent } from "@/lib/api";

// Minimal Web Speech typings (not in every TS DOM lib).
type RecognitionResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noopSubscribe = () => () => {};
/** Client-only capability flags (false during SSR so hydration matches). */
export function useSpeechSupport() {
  const recognition = useSyncExternalStore(noopSubscribe, () => !!recognitionCtor(), () => false);
  const synthesis = useSyncExternalStore(noopSubscribe, () => typeof window !== "undefined" && "speechSynthesis" in window, () => false);
  return { recognition, synthesis };
}

type Handlers = {
  onTeacherText: (text: string, frame?: FramePayload) => void;
  onHeard: (text: string, final: boolean) => void;
  onError: (message: string) => void;
};

type ClientEvent = { type: "sync_frame" } | { type: "explain_frame" } | { type: "text_doubt"; question: string };

/**
 * The backend's text-based voice teacher: a WebSocket that receives
 * sync_frame / explain_frame / text_doubt and replies with teacher_text.
 * Speech in uses the browser's SpeechRecognition; speech out uses speechSynthesis,
 * and recognition is paused while the teacher is talking so it doesn't hear itself.
 */
export function useVoiceTeacher(handlers: Handlers) {
  const h = useRef(handlers);
  useEffect(() => { h.current = handlers; });

  const ws = useRef<WebSocket | null>(null);
  const wsSid = useRef<string | null>(null);
  const ready = useRef<Promise<void> | null>(null);
  const rec = useRef<Recognition | null>(null);
  const micWanted = useRef(false);
  // Late-bound so recognition callbacks always call the latest versions.
  const sendRef = useRef<(e: ClientEvent) => Promise<void>>(async () => {});
  const startRecognitionRef = useRef<() => void>(() => {});

  const [status, setStatus] = useState("Voice teacher idle");
  const [micOn, setMicOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const startRecognition = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || rec.current) return;
    const r = new Ctor();
    r.continuous = true;
    r.interimResults = true;
    r.lang = "en-US";
    r.onresult = e => {
      let finalText = "", interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript + " "; else interim += res[0].transcript + " ";
      }
      if (interim.trim()) h.current.onHeard(interim.trim(), false);
      const q = finalText.trim();
      if (q) {
        h.current.onHeard(q, true);
        void sendRef.current({ type: "text_doubt", question: q });
      }
    };
    r.onend = () => {
      rec.current = null;
      if (micWanted.current && !window.speechSynthesis?.speaking) startRecognitionRef.current();
    };
    r.onerror = e => { if (e.error === "not-allowed") { micWanted.current = false; setMicOn(false); setStatus("Microphone permission denied"); } };
    try { r.start(); rec.current = r; } catch { rec.current = null; }
  }, []);

  const stopRecognition = useCallback(() => {
    const r = rec.current;
    if (!r) return;
    r.onend = null;
    try { r.stop(); } catch {}
    rec.current = null;
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.onstart = () => { setSpeaking(true); stopRecognition(); };
      const done = () => { setSpeaking(false); if (micWanted.current) startRecognitionRef.current(); };
      u.onend = done;
      u.onerror = done;
      window.speechSynthesis.speak(u);
    } catch {}
  }, [stopRecognition]);

  const close = useCallback(() => {
    ws.current?.close();
    ws.current = null;
    wsSid.current = null;
    ready.current = null;
  }, []);

  const connect = useCallback((sessionId: string): Promise<void> => {
    if (ws.current && wsSid.current === sessionId && ready.current && ws.current.readyState <= WebSocket.OPEN) return ready.current;
    close();
    setStatus("Connecting to the voice teacher…");
    const sock = new WebSocket(voiceSocketUrl(sessionId));
    ws.current = sock;
    wsSid.current = sessionId;
    ready.current = new Promise<void>((resolve, reject) => {
      sock.onmessage = ev => {
        let msg: VoiceEvent;
        try { msg = JSON.parse(String(ev.data)); } catch { return; }
        if (msg.type === "ready") { setStatus("Voice teacher ready"); resolve(); }
        else if (msg.type === "teacher_text") { h.current.onTeacherText(msg.text, msg.frame); speak(msg.text); }
        else if (msg.type === "turn_complete") setBusy(false);
        else if (msg.type === "error") { setBusy(false); setStatus(msg.message); h.current.onError(msg.message); reject(new Error(msg.message)); }
      };
      sock.onerror = () => { setStatus("Voice connection failed"); reject(new Error("Voice connection failed")); };
      sock.onclose = () => {
        if (ws.current === sock) { ws.current = null; ready.current = null; wsSid.current = null; }
        setBusy(false);
        setStatus(s => (s === "Voice teacher ready" ? "Voice teacher disconnected" : s));
      };
    });
    // Avoid unhandled rejections when nobody is awaiting this attempt.
    ready.current.catch(() => {});
    return ready.current;
  }, [close, speak]);

  const sessionRef = useRef<string | null>(null);
  const send = useCallback(async (event: ClientEvent) => {
    const sid = sessionRef.current;
    if (!sid) return;
    try {
      await connect(sid);
      setBusy(true);
      ws.current?.send(JSON.stringify(event));
    } catch (e) {
      setBusy(false);
      h.current.onError(e instanceof Error ? e.message : String(e));
    }
  }, [connect]);
  useEffect(() => { sendRef.current = send; startRecognitionRef.current = startRecognition; });

  /** Point the teacher at the current backend session (reconnects lazily on next use). */
  const setSession = useCallback((sid: string | null) => {
    if (sessionRef.current !== sid) { sessionRef.current = sid; close(); }
  }, [close]);

  const startMic = useCallback(async () => {
    const sid = sessionRef.current;
    if (!sid) return;
    try { await connect(sid); } catch { return; }
    micWanted.current = true;
    setMicOn(true);
    setStatus("Listening — ask your doubt out loud");
    startRecognition();
  }, [connect, startRecognition]);

  const stopMic = useCallback(() => {
    micWanted.current = false;
    setMicOn(false);
    stopRecognition();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setStatus(ws.current ? "Voice teacher ready" : "Voice teacher idle");
  }, [stopRecognition]);

  useEffect(() => () => {
    micWanted.current = false;
    stopRecognition();
    ws.current?.close();
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }, [stopRecognition]);

  return { status, micOn, busy, speaking, setSession, send, startMic, stopMic, speak };
}
