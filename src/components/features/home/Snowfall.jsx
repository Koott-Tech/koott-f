'use client';

/**
 * A light snowfall in Home's hero in the Christmas season (D11.2). Few, soft,
 * slow flakes of different sizes, each swaying on its own; one canvas that
 * fills the hero's sky card (its parent) and only snows there (user, 19 Dec),
 * never taking a tap (pointer-events none).
 *
 * Cheap on phones: one flake per ~38 px of width (12 to 34), the canvas at
 * most 1.5x the device pixels, one draw per frame. It stops while the tab is
 * hidden or the canvas is off screen, and it is never started under reduced
 * motion (Home does not render it then; it checks again itself).
 */

import { useEffect, useRef } from 'react';
import s from './Snowfall.module.css';

/** How many flakes for a screen `width` px wide. */
export const flakeCount = (width) => Math.round(Math.min(48, Math.max(22, width / 24)));

function makeFlake(w, h, anywhere) {
  const r = 1.1 + Math.random() * Math.random() * 3; // mostly small, a few larger
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10 - Math.random() * 40,
    r,
    vy: 10 + r * 7 + Math.random() * 6, // px per second: larger flakes fall a little faster
    sway: 6 + Math.random() * 16, // px either side
    swaySpeed: 0.25 + Math.random() * 0.5, // radians per second
    phase: Math.random() * Math.PI * 2,
    alpha: 0.6 + Math.random() * 0.4,
  };
}

export default function Snowfall() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext?.('2d');
    if (!ctx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let w = 0;
    let h = 0;
    let flakes = [];
    let frame = 0;
    let last = 0;
    let onScreen = true;
    const colour = getComputedStyle(canvas).color; // the flakes' colour (Snowfall.module.css)
    const size = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const box = canvas.parentElement || canvas;
      w = box.clientWidth || window.innerWidth;
      h = box.clientHeight || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = flakeCount(w);
      flakes = flakes.slice(0, n);
      while (flakes.length < n) flakes.push(makeFlake(w, h, true));
    };
    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = colour;
      // White flakes over a mostly white page: a soft blue-grey halo keeps them visible.
      ctx.shadowColor = 'rgba(84, 112, 140, 0.45)';
      ctx.shadowBlur = 4;
      flakes.forEach((f, i) => {
        f.y += f.vy * dt;
        f.phase += f.swaySpeed * dt;
        if (f.y - f.r > h) { flakes[i] = makeFlake(w, h, false); return; }
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };
    const start = () => {
      if (frame || document.visibilityState === 'hidden' || !onScreen) return;
      last = 0;
      frame = requestAnimationFrame(draw);
    };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const onVisibility = () => (document.visibilityState === 'hidden' ? stop() : start());
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) start(); else stop(); })
      : null;
    size();
    start();
    io?.observe(canvas);
    window.addEventListener('resize', size);
    const ro = typeof ResizeObserver === 'function' && canvas.parentElement ? new ResizeObserver(size) : null;
    ro?.observe(canvas.parentElement);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      io?.disconnect();
      window.removeEventListener('resize', size);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return <canvas ref={ref} className={s.snow} aria-hidden="true" />;
}
