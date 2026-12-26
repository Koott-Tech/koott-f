'use client';

/**
 * Whether a couple's single session booked on the website pays the therapist the couple's rate or one
 * person's (story 5.8). koott-b keeps the setting and its history; it counts for sessions booked from
 * then on. Only a press on the switch sends it, never the save of a therapist's rates.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Switch } from '@/components/board/base/switch/switch';
import { financeApi } from '@/lib/api/staff';
import LoadError from './LoadError';
import { CARD } from './financeUi';

const LOAD_FAILED = 'Could not load this setting. Please try again.';
const SAVE_FAILED = 'Could not save this setting. Please try again.';
const NO_ANSWER = 'There was no answer, so your change may still be saved. Press "Try again" to see the setting as it is now.';

const when = (iso) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
};

/** koott-b's setting, or an error: a missing `on` must never show as off. */
const settingOf = (response, otherwise) => {
  if (response?.success === true && typeof response.data?.on === 'boolean') return response.data;
  throw new Error(response?.message || otherwise);
};

/** koott-b itself said no. Anything else (no answer, a server in between) may still be saved after the read below. */
const refused = (err) => (err?.status >= 400 && err.status < 500) || err?.code === 'INTERNAL_ERROR';

export default function CoupleRateSetting() {
  const [setting, setSetting] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | missing | failed
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');
  const [unclear, setUnclear] = useState(false); // the last change may still be saved
  const [saving, setSaving] = useState(false);
  const busy = useRef(false); // a second press before the first is drawn
  const seq = useRef(0);
  const card = useRef(null);

  /** Resolves to the setting, or null when it could not be read. */
  const load = useCallback(async () => {
    seq.current += 1;
    const mine = seq.current;
    try {
      const data = settingOf(await financeApi.getCoupleRate({ fresh: true }), LOAD_FAILED);
      if (seq.current === mine) { setSetting(data); setState('ready'); }
      return data;
    } catch (err) {
      if (seq.current === mine) {
        setSetting(null); // what an earlier read said must not stay up as if it still counted
        setProblem(err?.message || LOAD_FAILED);
        setState(err?.status === 404 ? 'missing' : 'failed'); // 404: a koott-b from before this setting
      }
      return null;
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const retry = async () => {
    card.current?.focus(); // the button goes away: the keyboard's place stays on the card
    setState('loading');
    setUnclear(false);
    setProblem('');
    setMessage('');
    await load();
  };

  const change = async (on) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setUnclear(false);
    setMessage('');
    setProblem('');
    try {
      const response = await financeApi.setCoupleRate(on);
      setSetting(settingOf(response, SAVE_FAILED));
      setMessage(response.message || '');
    } catch (err) {
      const now = await load(); // what koott-b has now
      const said = refused(err) ? err.message || SAVE_FAILED : '';
      if (!now) {
        if (said) setProblem((failed) => `${said} ${failed}`);
      } else if (now.on !== on) {
        setProblem(said || NO_ANSWER);
        setUnclear(!said);
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const changedAt = when(setting?.changed_at);
  return (
    <section ref={card} tabIndex={-1} aria-label="Couple sessions booked on the website" className={`${CARD} p-4 outline-none sm:p-5`}>
      {state === 'loading' && <p className="text-body-regular text-text-secondary">Loading…</p>}
      {state === 'missing' && (
        <p className="text-body-regular text-text-secondary">The setting for couple sessions booked on the website is not available yet.</p>
      )}
      {state === 'failed' && <LoadError message={problem} onRetry={retry} />}
      {state === 'ready' && (
        <div className="flex flex-col items-start gap-2">
          {/* Read-only while it saves, not disabled: the keyboard's place stays on it. */}
          <Switch isSelected={setting.on} isReadOnly={saving} onChange={change}>
            Couple&apos;s rate for couple sessions booked on the website
          </Switch>
          <p className="text-body-regular text-text-primary">
            {setting.on ? "On: the therapist gets the couple's rate." : 'Off: the therapist gets the rate for one person.'}
          </p>
          <p className="text-caption-1-regular text-text-secondary">
            A change counts for sessions booked from now on. Sessions already booked do not change. A session that was paid before a change but booked after it follows the new setting. Couple packages and sessions booked by staff do not follow this setting.
          </p>
          {changedAt && (
            <p className="text-caption-1-regular text-text-secondary">
              Last changed on {changedAt}{setting.changed_by ? ` by ${setting.changed_by}` : ''}.
            </p>
          )}
          {problem && <LoadError message={problem} onRetry={unclear ? retry : undefined} className="w-full" />}
          <p role="status" className="text-body-regular text-text-primary empty:hidden">{saving ? 'Saving…' : message}</p>
        </div>
      )}
    </section>
  );
}
