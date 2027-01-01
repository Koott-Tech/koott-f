'use client';

/**
 * A list to choose one therapist from (1 Jan 2027 design; Figma 11001:10342, "Change
 * therapist" in booking, and the same list after paying). It draws and reports; it reads
 * nothing and knows nothing of booking.
 *
 *   items    [{ id, name, role, line, photo, voice, right, rightSub, selected }]
 *              line       "3+ yrs, Malayalam and 1 more" (lib/therapistCards' pickLine)
 *              voice      the voice intro's address; without one there is no play button
 *              right      the right-hand slot's first line ("₹1,299"), rightSub its second
 *              selected   the one chosen now: the outline
 *   tabs     [{ id, label }]   the switch over the list ("Free at 7:00 PM" / "Everyone");
 *            left out, no switch
 *   tab      the tab shown, onTab (id) => void
 *   onPick   (item) => void   a tap is the answer
 *   busy     the list is being read: loading shapes (after `items`, when there are some)
 *   empty    what to say (or draw) when the list is empty
 */

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { Skeleton } from '@/components/primitives/Skeleton';
import { TabPanel } from '@/components/primitives/Tabs';
import { useIntroAudio } from '../VoiceRing';
import s from './TherapistPickList.module.css';

const initialsOf = (name) => String(name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** The play button over the photo: the therapist's voice, one at a time on the page. */
function Hear({ name, voice }) {
  const [playing, setPlaying] = useState(false);
  const intro = useIntroAudio(voice, () => setPlaying(false));
  const toggle = async () => {
    if (playing) { intro.pause(); setPlaying(false); return; }
    setPlaying(true);
    if (!(await intro.play())) setPlaying(false);
  };
  return (
    <button type="button" className={s.hear} aria-label={playing ? `Stop ${name}` : `Hear ${name}`} onClick={toggle}>
      {playing
        ? <span className={s.stop}><Image src="/design/card2/pause.svg" alt="" width={12} height={12} style={{ width: 12, height: 12 }} unoptimized /></span>
        : <Image src="/design/koott/hear-them.svg" alt="" width={30} height={30} style={{ width: 30, height: 30 }} unoptimized />}
    </button>
  );
}

function Row({ item, onPick }) {
  const { name, role, line, photo, voice, right, rightSub, selected } = item;
  return (
    <li className={clsx(s.row, selected && s.isSelected)} data-therapist={item.id}>
      {/* The whole row is this button; the play button lies over it. */}
      <button type="button" className={s.pick} aria-pressed={Boolean(selected)} onClick={() => onPick(item)}>
        <span className={s.photoRoom}>
          {photo
            ? <Image className={s.photo} src={photo} alt="" width={56} height={56} style={{ width: 56, height: 56 }} unoptimized />
            : <span className={clsx(s.photo, s.initials)} aria-hidden="true">{initialsOf(name)}</span>}
        </span>
        <span className={s.text}>
          <span className={s.name}>{name}</span>
          {role ? <span className={s.role}>{role}</span> : null}
          {line ? <span className={s.line}>{line}</span> : null}
        </span>
        {right ? (
          <span className={s.right}>
            <span className={s.rightMain}>{right}</span>
            {rightSub ? <span className={s.rightSub}>{rightSub}</span> : null}
          </span>
        ) : null}
      </button>
      {voice ? <Hear name={name} voice={voice} /> : null}
    </li>
  );
}

const Bones = ({ count }) => Array.from({ length: count }, (_, i) => (
  <Skeleton key={i} shape="block" height={92} className={s.bone} />
));

/** The list alone while nothing is known yet. */
export function TherapistPickListSkeleton({ count = 5 }) {
  return <div className={s.list} role="status" aria-label="Loading therapists"><Bones count={count} /></div>;
}

export function TherapistPickList({ items = [], tabs, tab, onTab, onPick, busy = false, empty = null, className }) {
  const list = (
    <>
      {items.length ? <ul className={s.list} aria-label="Therapists">{items.map((item) => <Row key={item.id} item={item} onPick={onPick} />)}</ul> : null}
      {busy ? <TherapistPickListSkeleton count={items.length ? 1 : 5} /> : null}
      {!busy && !items.length && empty ? <div className={s.empty}>{empty}</div> : null}
    </>
  );
  if (!tabs?.length) return <div className={clsx(s.panel, className)}>{list}</div>;
  return (
    <Segmented className={clsx(s.tabs, className)} selectedKey={tab} onSelectionChange={(k) => onTab(String(k))}>
      <SegmentedList aria-label="Which therapists" fullWidth className={s.track}>
        {tabs.map((t) => <Segment key={t.id} id={t.id} className={s.segment} thumbClassName={s.thumb}>{t.label}</Segment>)}
      </SegmentedList>
      {tabs.map((t) => <TabPanel key={t.id} id={t.id} className={s.panel}>{t.id === tab ? list : null}</TabPanel>)}
    </Segmented>
  );
}

export default TherapistPickList;
