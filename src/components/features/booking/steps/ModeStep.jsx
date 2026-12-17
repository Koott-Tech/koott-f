'use client';

import { Button } from '@/components/primitives/Button';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { TabPanel } from '@/components/primitives/Tabs';
import { MODES, PLACES } from '../constants';
import s from './Steps.module.css';

/* Figma 7858:85858's icons, drawn in the lime the frame uses (currentColor). */
export const MODE_ICON = {
  audio: <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M18 14.1v2.5a1.7 1.7 0 0 1-1.8 1.7 16.5 16.5 0 0 1-7.2-2.6 16.2 16.2 0 0 1-5-5A16.5 16.5 0 0 1 1.4 3.4 1.7 1.7 0 0 1 3.1 1.5h2.5a1.7 1.7 0 0 1 1.7 1.4c.1.8.3 1.6.6 2.4a1.7 1.7 0 0 1-.4 1.7l-1 1a13.3 13.3 0 0 0 5 5l1-1a1.7 1.7 0 0 1 1.8-.4c.8.3 1.6.5 2.4.6a1.7 1.7 0 0 1 1.4 1.8Z" fill="currentColor" /></svg>,
  video: <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M18.3 6.7 14.2 10l4.1 3.3V6.7Z" fill="currentColor" /><rect x="1.7" y="5" width="11.7" height="10" rx="2.5" fill="currentColor" /></svg>,
  chat: <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M3.3 4.2A2.5 2.5 0 0 1 5.8 1.7h8.4a2.5 2.5 0 0 1 2.5 2.5v6.6a2.5 2.5 0 0 1-2.5 2.5H8.1l-3.4 2.9a.8.8 0 0 1-1.4-.6V4.2Z" fill="currentColor" /><path d="M7 6.5h6M7 9.5h3.5" stroke="var(--k-neutral-0)" strokeWidth="1.4" strokeLinecap="round" /></svg>,
};
const PIN = <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 18s6-5.2 6-10A6 6 0 1 0 4 8c0 4.8 6 10 6 10Z" fill="currentColor" /><circle cx="10" cy="8" r="2.2" fill="var(--k-neutral-0)" /></svg>;

/** A maps search for the address (koott-b stores no map URL for most clinics). */
export const mapsUrl = (address, url) => url
  || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(address || '').replace(/\s+/g, ' ').trim())}`;

/** The clinic card: its address and a link that opens it in a maps app (B6). */
export function ClinicCard({ address, mapUrl }) {
  if (!address) return null;
  return (
    <div className={s.clinic} data-clinic="">
      <div className={s.clinicHead}>
        <span className={s.modeIcon}>{PIN}</span>
        <span>
          <span className={s.clinicLabel}>Clinic address</span>
          <span className={s.clinicAddress}>{address}</span>
        </span>
      </div>
      <a className={s.mapLink} href={mapsUrl(address, mapUrl)} target="_blank" rel="noopener noreferrer">Open in Maps</a>
    </div>
  );
}

/**
 * Session mode (Figma 7858:85858 online, 10280:29449 in-person; B6). Online: a row per
 * call mode, icons without a tile; a tap is the answer. In-person: the call rows go,
 * the clinic's address shows with a map link, and Continue moves on.
 */
export function ModeStep({ place, mode, onPlace, onMode, onInPerson, address, mapUrl }) {
  const shownPlace = place || 'online';
  return (
    <Segmented className={s.segments} selectedKey={shownPlace} onSelectionChange={(k) => onPlace(String(k))}>
      <SegmentedList aria-label="Where" className={s.segTrack}>
        {PLACES.map(([k, label]) => <Segment key={k} id={k} className={s.seg}>{label}</Segment>)}
      </SegmentedList>
      <TabPanel id="online">
        <div className={`${s.list} ${s.modeList}`} role="group" aria-label="How">
          {MODES.map(([k, label]) => (
            <button
              key={k} type="button" aria-pressed={place === 'online' && mode === k}
              className={`${s.card} ${s.mode}`} onClick={() => onMode(k)}
            >
              <span className={s.modeIcon}>{MODE_ICON[k]}</span>
              <span className={s.modeLabel}>{label}</span>
            </button>
          ))}
        </div>
      </TabPanel>
      <TabPanel id="in_person">
        <div className={s.list}>
          {address
            ? <ClinicCard address={address} mapUrl={mapUrl} />
            : <p className={s.someoneText}>You&apos;ll find the clinic address on your session page once it is booked.</p>}
          <Button size="lg" fullWidth onPress={onInPerson}>Continue</Button>
        </div>
      </TabPanel>
    </Segmented>
  );
}

export default ModeStep;
