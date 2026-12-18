'use client';

/**
 * BigStat (sections, story 6.1): About's "Ghost stat" (Figma 10183:13951): a
 * faded numeral (Bold 128/160) behind its label. Once the stat comes into
 * view the numeral counts up from 0 to its value (about 1.2 s, eased out);
 * with reduced motion, or before the page's script runs, it shows the final
 * value. Assistive tech reads the final value and the label once.
 *
 *   <BigStat value="32K" label="Session hours completed with care" />
 *
 * The count keeps the value's own text around the number ("45+", "32K").
 */
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import styles from './BigStat.module.css';

const COUNT_MS = 1200;

/** "32K" → { lead: '', n: 32, tail: 'K' }; null when there is no number. */
export function splitStat(value) {
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(String(value ?? ''));
  if (!m) return null;
  return { lead: m[1], n: Number(m[2].replace(/,/g, '')), tail: m[3], comma: m[2].includes(',') };
}

export function BigStat({ value, label }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const parts = splitStat(value);
    const el = ref.current;
    if (!parts || !el || prefersReducedMotion() || typeof IntersectionObserver !== 'function') return undefined;
    const format = (n) => `${parts.lead}${parts.comma ? n.toLocaleString('en-IN') : n}${parts.tail}`;
    // Start from 0 on the next frame (the server's HTML and a still page keep the final value).
    let raf = requestAnimationFrame(() => setShown(format(0)));
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      io.disconnect();
      cancelAnimationFrame(raf);
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / COUNT_MS);
        const eased = 1 - (1 - t) ** 3;
        setShown(format(Math.round(parts.n * eased)));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);

  return (
    <div ref={ref} className={styles.stat}>
      <span className={styles.value} aria-hidden="true">{shown}</span>
      <p className={styles.label}>
        <span className={styles.srOnly}>{value} </span>
        {label}
      </p>
    </div>
  );
}

export default BigStat;
