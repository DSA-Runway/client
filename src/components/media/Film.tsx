"use client";

import { useEffect, useRef } from "react";

export type FilmName =
  | "takeoff"
  | "runway-night"
  | "binary-search"
  | "bubble-sort"
  | "graph-bfs"
  | "linked-list-reverse"
  | "keyboard-typing";

export const filmPoster = (name: FilmName) => `/media/posters/${name}.jpg`;
export const filmSrc = (name: FilmName) => `/media/video/${name}.mp4`;

/**
 * One of the seven looping films in /public/media (1280x720, H.264, silent).
 *
 * - Shows its poster straight away; the video is only fetched and played while
 *   it is on screen, and paused when it scrolls away.
 * - Under prefers-reduced-motion it never plays: the poster is the picture.
 * - Pass `label` when the film carries meaning (it becomes the accessible
 *   name); leave it out for a decorative background.
 * - `eager` for the film above the fold (the landing hero).
 *
 * Styling: className defaults to "film" (fills its box, object-fit: cover);
 * use "vid" for a 16:9 film inside a .hov card.
 */
export default function Film({
  name,
  label,
  eager = false,
  className = "film",
  style,
}: {
  name: FilmName;
  label?: string;
  eager?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // React sets `muted` as a property only after hydration; autoplay policies need it before play().
    v.muted = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    const sync = () => {
      if (onScreen && !reduce.matches && !document.hidden) void v.play().catch(() => {});
      else v.pause();
    };
    const io = new IntersectionObserver(entries => {
      onScreen = entries.some(e => e.isIntersecting);
      sync();
    }, { rootMargin: "160px 0px" });
    io.observe(v);
    reduce.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      reduce.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      style={style}
      poster={filmPoster(name)}
      preload={eager ? "auto" : "none"}
      muted
      loop
      playsInline
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <source src={filmSrc(name)} type="video/mp4" />
    </video>
  );
}
