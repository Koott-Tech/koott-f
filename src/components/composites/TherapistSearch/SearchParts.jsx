'use client';

/**
 * The small parts the search draws (1 Jan 2027 design, section C), in the overlay and
 * in the listing's "No one fits all of this" (C16):
 *
 *   SearchRow     icon or photo, the name with the typed letters bold, a line, an arrow
 *   PeopleCard    "Therapists for anxiety" with up to three faces
 *   PartChip      "Free today ×", one filter that can be taken away
 *   CareCard      "Not sure what to search?" with Chat (WhatsApp)
 *   CrisisHelp    the helpline card of the listing and above a crisis concern's results
 *   CrisisNow     C20: the overlay for words of someone at risk
 */

import { Fragment, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import clsx from 'clsx';
import { KoottIcon } from '@/components/composites/FilterParts';
import { countryOfZone } from '@/lib/timeZoneCountry';
import { TELE_MANAS_PHONE, TELE_MANAS_TEL, whatsappUrl } from '@/lib/contact';
import { highlight } from './searchSuggest';
import { EMERGENCY_DEFAULT, EMERGENCY_NUMBERS } from './searchWords';
import s from './SearchParts.module.css';

export const HELP_ICON = '/design/koott/glass-help.svg';

/** A Figma asset, drawn at its own size (the site's `img { height: auto }` needs inline sizes). */
export function Svg({ name, size, className }) {
  return (
    <Image src={`/design/search/${name}.svg`} alt="" width={size} height={size} unoptimized aria-hidden="true"
      className={className} style={{ width: size, height: size }} />
  );
}

export function Photo({ src, name, size }) {
  if (!src) return <span className={s.initial} style={{ width: size, height: size }} aria-hidden="true">{(name || '?').charAt(0)}</span>;
  return <Image src={src} alt="" width={size} height={size} unoptimized className={s.photo} style={{ width: size, height: size }} />;
}

const Marked = ({ text, query }) => highlight(text, query).map((p, i) => (p.hit ? <b key={i}>{p.text}</b> : <Fragment key={i}>{p.text}</Fragment>));

export function SearchRow({ icon, person = null, title, sub, query = '', href, onPress }) {
  const body = (
    <>
      {person ? <Photo src={person.photo} name={person.name} size={38} /> : <span className={s.rowIcon}><KoottIcon src={icon} size={28} /></span>}
      <span className={s.rowText}>
        <span className={s.rowTitle}><Marked text={title} query={query} /></span>
        {sub ? <span className={s.rowSub}>{sub}</span> : null}
      </span>
      <Svg name="arrow-out" size={9.6} className={s.arrow} />
    </>
  );
  if (href) return <Link className={s.row} href={href} onClick={onPress} data-search-item="">{body}</Link>;
  return <button type="button" className={s.row} onClick={onPress} data-search-item="">{body}</button>;
}

export function PeopleCard({ title, faces = [], onPress }) {
  return (
    <button type="button" className={s.people} onClick={onPress} data-search-item="">
      {faces.length ? (
        <span className={s.faces} aria-hidden="true">
          {faces.map((f) => <Photo key={f.id} src={f.photo} size={36} />)}
        </span>
      ) : null}
      <span className={s.peopleTitle}>{title}</span>
      <Svg name="arrow-out" size={9.6} className={s.arrow} />
    </button>
  );
}

export function PartChip({ icon, label, onRemove }) {
  return (
    <button type="button" className={s.part} onClick={onRemove} aria-label={`Remove ${label}`} data-search-item="">
      {icon ? <KoottIcon src={icon} size={22} /> : null}
      {label}
      <Svg name="remove" size={16} />
    </button>
  );
}

export function CareCard({ title, text, className }) {
  return (
    <div className={clsx(s.care, className)}>
      <KoottIcon src={HELP_ICON} size={40} />
      <span className={s.careText}>
        <span className={s.careTitle}>{title}</span>
        <span className={s.careSub}>{text}</span>
      </span>
      <a className={s.careLink} href={whatsappUrl()} target="_blank" rel="noopener noreferrer" aria-label={`Chat: ${title}`} data-search-item="">Chat</a>
    </div>
  );
}

/**
 * The helpline card: above results that offer a crisis concern, and on the listing and
 * Home while that concern is applied (searchSuggest appliesCrisis).
 */
export function CrisisHelp({ className }) {
  return (
    <div className={clsx(s.crisisCard, className)} role="note">
      <h2 className={s.crisisTitle}>You don’t have to handle this alone</h2>
      <p className={s.crisisText}>If you or someone you know is at risk right now, please call the national Tele MANAS helpline.</p>
      <a className={s.call} href={TELE_MANAS_TEL}><Svg name="phone" size={18} />Call 1-800-891-4416</a>
    </div>
  );
}

const still = () => () => {};
/** The number to call in danger where this phone is (searchWords EMERGENCY_NUMBERS). */
const localEmergency = () => {
  try {
    return EMERGENCY_NUMBERS[countryOfZone(Intl.DateTimeFormat().resolvedOptions().timeZone).code] || EMERGENCY_DEFAULT;
  } catch (_) {
    return EMERGENCY_DEFAULT;
  }
};

/** C20. The words are never saved, sent or put in the URL (TherapistSearch). */
export function CrisisNow() {
  const number = useSyncExternalStore(still, localEmergency, () => EMERGENCY_DEFAULT);
  return (
    <div className={s.now}>
      <h2 className={s.nowTitle}>You don’t have to handle this alone</h2>
      <p className={s.nowText}>If you or someone near you is in danger, please call now.</p>
      <a className={s.solid} href={`tel:${number}`} data-search-item="">{`Call ${number}`}</a>
      <a className={s.outline} href={TELE_MANAS_TEL} aria-label={`Government helplines, Tele MANAS, ${TELE_MANAS_PHONE}`} data-search-item="">
        Government helplines
        <span className={s.wideNumber}>{TELE_MANAS_PHONE}</span>
      </a>
      <CareCard className={s.nowCare} title="Talk to our care team" text="For support that isn’t an emergency." />
    </div>
  );
}
