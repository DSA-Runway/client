"use client";

// Browser speech for the tutor: speech-to-text (SpeechRecognition / webkitSpeechRecognition) for
// dictating into the chat input, and text-to-speech (speechSynthesis) for reading a reply aloud.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type RecResult = { isFinal: boolean; 0: { transcript: string } };
type RecEvent = { resultIndex: number; results: ArrayLike<RecResult> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecCtor = new () => Recognition;

function getCtor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noopSubscribe = () => () => {};

/** `onText` receives each finalised phrase. */
export function useSpeech(onText: (text: string) => void) {
  const supported = useSyncExternalStore(noopSubscribe, () => getCtor() !== null, () => false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const cbRef = useRef(onText);
  useEffect(() => { cbRef.current = onText; }, [onText]);
  useEffect(() => () => recRef.current?.abort(), []);

  const toggle = () => {
    if (listening) { recRef.current?.stop(); return; }
    const Ctor = getCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = e => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text.trim()) cbRef.current(text.trim());
    };
    rec.onerror = e => setError(e.error === "not-allowed" ? "Microphone permission denied" : `Voice input error: ${e.error}`);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setError(null);
    try { rec.start(); setListening(true); } catch { setListening(false); }
  };

  return { supported, listening, error, toggle };
}

const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Markdown markers are not read out. */
const plain = (text: string) => text.replace(/```\w*/g, "").replace(/\*\*|`/g, "").replace(/^- /gm, "");

/** Read one message aloud at a time; `toggle` on the message being read stops it. */
export function useSpeak() {
  const supported = useSyncExternalStore(noopSubscribe, canSpeak, () => false);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  useEffect(() => () => { if (canSpeak()) window.speechSynthesis.cancel(); }, []);

  const toggle = (id: number, text: string) => {
    if (!canSpeak()) return;
    window.speechSynthesis.cancel();
    if (speakingId === id) { setSpeakingId(null); return; }
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = navigator.language || "en-US";
    // cancel() above ends the previous utterance asynchronously; only clear our own id
    u.onend = u.onerror = () => setSpeakingId(cur => (cur === id ? null : cur));
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  };

  return { supported, speakingId, toggle };
}
