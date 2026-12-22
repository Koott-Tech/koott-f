'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * One finance read for a page or a card. `read` returns the API's answer (financeApi throws when it
 * failed); wrap it in useCallback, a new `read` loads again. Money is on these screens, so a failed
 * load leaves `data` empty: the figures of the last period never stay up as if they were the new
 * ones. An answer that comes after a newer read has started is dropped.
 */
export function useFinanceLoad(read, { ready = true, fallback = 'Could not load' } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    seq.current += 1;
    const mine = seq.current;
    setLoading(true);
    setError('');
    try {
      const r = await read();
      if (seq.current !== mine) return;
      if (!r?.data) throw new Error(r?.message || fallback);
      setData(r.data);
    } catch (e) {
      if (seq.current !== mine) return;
      setData(null);
      setError(e?.message || fallback);
    } finally {
      if (seq.current === mine) setLoading(false);
    }
  }, [read, fallback]);

  useEffect(() => { if (ready) reload(); }, [ready, reload]);

  return { data, setData, error, loading, reload };
}
