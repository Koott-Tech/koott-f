'use client';

/**
 * "View more" under the Blog hub's topics (Figma 10312:11117): every category
 * as a row (`children`, in the server's HTML but hidden), shown when pressed;
 * the button then goes and focus moves to the first new row.
 */
import { useRef, useState } from 'react';
import styles from './Blog.module.css';

export function TopicsMore({ label, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const show = () => {
    setOpen(true);
    requestAnimationFrame(() => box.current?.querySelector('a')?.focus());
  };
  return (
    <>
      {open ? null : (
        <button type="button" className={styles.more} onClick={show} aria-controls="blog-all-categories" aria-expanded={false}>
          {label}
        </button>
      )}
      <div id="blog-all-categories" ref={box} hidden={!open} className={styles.moreRows}>{children}</div>
    </>
  );
}

export default TopicsMore;
