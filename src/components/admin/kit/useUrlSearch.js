'use client';

import { useEffect, useState } from 'react';
import { useDebouncedValue } from './useInfiniteList';

/**
 * useUrlSearch(f, key = 'q', ms = 300) → [typed, setTyped]: a search box
 * over a useUrlFilters text key. What is typed shows at once and reaches
 * the URL (and the list) once it has held still for `ms`. When the URL's
 * value changes another way (a saved view, Clear all, back / forward), the
 * box follows it.
 *
 *   const f = useUrlFilters(SCHEMA);
 *   const [typed, setTyped] = useUrlSearch(f, 'q');
 *   <SearchField value={typed} onChange={setTyped} />
 */
export default function useUrlSearch(f, key = 'q', ms = 300) {
  const urlValue = f.filters[key] ?? '';
  const [typed, setTyped] = useState(urlValue);
  const debounced = useDebouncedValue(typed, ms);
  const { setFilters } = f;

  useEffect(() => {
    setFilters((prev) => (prev[key] === debounced ? {} : { [key]: debounced }));
  }, [debounced, setFilters, key]);

  // The URL moved on its own: show its value (adjusting state in render).
  const [seen, setSeen] = useState(urlValue);
  if (urlValue !== seen) {
    setSeen(urlValue);
    if (urlValue !== debounced) setTyped(urlValue);
  }

  return [typed, setTyped];
}
