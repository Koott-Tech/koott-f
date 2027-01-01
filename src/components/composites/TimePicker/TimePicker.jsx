'use client';

/**
 * Pick a day and a start time with a therapist (1 Jan 2027 design, Figma 10901:7329 to
 * 10901:8281; Reschedule 10904:10702 is the same screen). It draws and reports; it
 * reads nothing and knows nothing of booking, so any page with free times can use it.
 *
 *   title         the heading ("Pick a time"); left out, no heading (in a sheet)
 *   titleRef      a ref for the heading, to move focus to it
 *   firstName     the therapist's first name, for the zone line and "… is fully booked"
 *   zone          { tz, abbr | short }   the zone the times are shown in
 *   onZone        () => void   opens the zone list; without it there is no zone chip
 *
 *   place         'online' | 'in_person'
 *   onPlace       (place) => void   without it there is no Online / In person switch
 *   placeName     "Koott, Calicut": the card under the switch while In person is on
 *
 *   todayKey      'YYYY-MM-DD', today in the zone
 *   days          ['YYYY-MM-DD', …]   the strip's days
 *   freeOn        (day) => [slot]     its free starts, soonest first: lib/sessionSlots
 *                                     fetchSlots' { date, time, startsAt, label }
 *   day, onDay    the day shown, (day) => void
 *   emptyWord     what a day without a free time says: 'Full' (default) or 'None'
 *   busy          the strip is being read: the days and times are loading shapes
 *   dayBusy       only the day shown is being read
 *   error, onRetry  the free times could not be read; Try again
 *   fullyBooked   no free time at all: the picture and its two lines replace the times
 *
 *   month, onMonth       the month's first day (a Date); (±n) => void moves it by n months
 *   monthFree            { day: [slot] } of that month
 *   monthBusy, monthError
 *   onMonthDay           (day) => void   a date picked in the month (default: onDay)
 *   monthIn              'sheet' (default), or 'inline' where the picker is in a sheet itself
 *
 *   slot, onPick  the time picked, (slot) => void   a tap is the answer
 *   taken         a slot someone else just got: struck through in its day until another is picked
 *
 * A day picked in the month and not in `days` gets its own card before "More".
 */

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { KoottGlass } from '@/components/composites/KoottGlass';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Segment, Segmented, SegmentedList } from '@/components/primitives/Segmented';
import { Sheet } from '@/components/primitives/Sheet';
import { Skeleton } from '@/components/primitives/Skeleton';
import { TabPanel } from '@/components/primitives/Tabs';
import { IST, dayKey, fromYmd, periodOf, timeLabel } from '@/lib/sessionSlots';
import { FEW_LEFT, MonthPanel } from './MonthPanel';
import { zoneLine } from './zoneLine';
import styles from './TimePicker.module.css';

const PERIODS = [['morning', 'Morning', 'sunrise'], ['afternoon', 'Afternoon', 'sun'], ['evening', 'Evening', 'moon']];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const at = (s) => new Date(s.startsAt).getTime();
const countText = (n) => (n <= FEW_LEFT ? `${n} left` : `${n} slots`);
/** The flags Figma draws beside a zone; any other zone has the globe. */
const FLAGS = { [IST]: '/design/booking4/flag-india.svg', 'Asia/Dubai': '/design/koott/flag-uae.svg' };

function ZoneChip({ zone, onZone, small = false }) {
  return (
    <button type="button" className={clsx(styles.zone, small && styles.isSmall)} onClick={onZone}>
      <span className={styles.sr}>Time zone </span>
      {FLAGS[zone.tz]
        ? <Image src={FLAGS[zone.tz]} alt="" width={22} height={16} style={{ width: 22, height: 16 }} />
        : <Icon name="globe-01" size={16} tone="current" />}
      {zone.abbr || zone.short}
      <span className={styles.sr}>, change</span>
    </button>
  );
}

function DayCard({ dayKey: key, todayKey, on, free, emptyWord, onPick }) {
  const d = fromYmd(key);
  return (
    <button type="button" className={styles.day} aria-pressed={on} disabled={!free} data-day={key} onClick={() => onPick(key)}>
      <span className={styles.dayBand}>{key === todayKey ? 'Today' : DOW[d.getDay()]}</span>
      <span className={styles.dayNumber}>
        {d.getDate()}
        <span className={styles.sr}> {d.toLocaleDateString('en-GB', { month: 'long' })}</span>
      </span>
      <span className={styles.dayCount} data-few={(free > 0 && free <= FEW_LEFT) || undefined}>{free ? countText(free) : emptyWord}</span>
    </button>
  );
}

const DaysSkeleton = () => (
  <div className={styles.days} aria-hidden="true">
    {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} shape="block" width={78} height={92} className={clsx(styles.bone, styles.boneDay)} />)}
  </div>
);
const TimesSkeleton = () => (
  <div className={styles.groups} aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <div key={i} className={styles.group}>
        <Skeleton shape="block" width={70} height={14} className={clsx(styles.bone, styles.boneLine)} />
        <div className={styles.times}>
          <Skeleton shape="block" height={46} className={clsx(styles.bone, styles.bonePill)} />
          <Skeleton shape="block" height={46} className={clsx(styles.bone, styles.bonePill)} />
        </div>
      </div>
    ))}
  </div>
);

/** The whole step while its page loads (Figma 10901:7283): the real title, the rest in grey. */
export function TimePickerSkeleton({ title }) {
  return (
    <div className={styles.picker} role="status" aria-busy="true">
      <span className={styles.sr}>Loading the free times</span>
      {title ? <div className={styles.head}><h1 className={styles.title}>{title}</h1></div> : null}
      <Skeleton shape="block" height={46} className={clsx(styles.bone, styles.boneSwitch)} />
      <DaysSkeleton />
      <TimesSkeleton />
    </div>
  );
}

function Times({ list, slot, taken, onPick, tz }) {
  return (
    <div className={styles.groups} role="group" aria-label="Free start times">
      {PERIODS.map(([id, label, icon]) => {
        const some = list.filter((x) => periodOf(x.startsAt, tz) === id);
        if (!some.length) return null;
        return (
          <div key={id} className={styles.group} role="group" aria-label={label}>
            <span className={styles.groupName} aria-hidden="true">
              <Image src={`/design/booking4/${icon}.svg`} alt="" width={17} height={17} style={{ width: 17, height: 17 }} />
              {label}
            </span>
            <div className={styles.times}>
              {some.map((x) => {
                const gone = Boolean(taken) && at(taken) === at(x);
                return (
                  <button
                    key={x.startsAt} type="button" className={styles.time} disabled={gone} data-taken={gone || undefined}
                    aria-pressed={!gone && Boolean(slot) && at(slot) === at(x)} onClick={() => onPick(x)}
                  >
                    {x.label || timeLabel(x.startsAt, tz)}
                    {gone ? <span className={styles.sr}>, just booked</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TimePicker({
  title, titleRef, firstName = '', zone, onZone, place = 'online', onPlace, placeName = 'Koott',
  todayKey, days, freeOn, day, onDay, emptyWord = 'Full', busy = false, dayBusy = false, error = false, onRetry, fullyBooked = false,
  month, onMonth, monthFree, monthBusy = false, monthError = false, onMonthDay, monthIn = 'sheet',
  slot = null, onPick, taken = null, className,
}) {
  const [monthOpen, setMonthOpen] = useState(false);
  const strip = useRef(null);
  const { tz } = zone;

  // The day shown is in sight: the soonest free one, or the one picked before.
  useEffect(() => {
    const rail = strip.current;
    const card = rail?.querySelector('[aria-pressed="true"]');
    if (!card) return;
    const left = card.offsetLeft - rail.offsetLeft;
    if (left < rail.scrollLeft || left + card.offsetWidth > rail.scrollLeft + rail.clientWidth) {
      rail.scrollLeft = Math.max(0, left - 16);
    }
  }, [day, busy, place]);

  const takenHere = taken && dayKey(taken.startsAt, tz) === day ? taken : null;
  const free = day ? freeOn(day) : [];
  const list = takenHere ? [...free.filter((x) => at(x) !== at(takenHere)), takenHere].sort((a, b) => at(a) - at(b)) : free;
  const shownDays = !day || days.includes(day) ? days : [...days, day];
  const line = tz === IST ? '' : zoneLine(tz, firstName, day ? fromYmd(day) : new Date());

  const closeMonth = () => {
    setMonthOpen(false);
    // Looked through and left: the month goes back to the day still shown.
    if (!day) return;
    const d = fromYmd(day);
    const away = (d.getFullYear() - month.getFullYear()) * 12 + d.getMonth() - month.getMonth();
    if (away) onMonth(away);
  };
  const pickMonthDay = (key) => { setMonthOpen(false); (onMonthDay || onDay)(key); };
  const panel = (
    <MonthPanel
      month={month} onMonth={onMonth} freeByDay={monthFree || {}} busy={monthBusy} error={monthError}
      todayKey={todayKey} day={day} emptyWord={emptyWord} onPick={pickMonthDay}
    />
  );

  const strips = busy ? <DaysSkeleton /> : (
    <div className={styles.days} ref={strip} role="group" aria-label="Choose a day">
      {shownDays.map((key) => (
        <DayCard
          key={key} dayKey={key} todayKey={todayKey} on={day === key && !fullyBooked} free={freeOn(key).length}
          emptyWord={emptyWord} onPick={onDay}
        />
      ))}
      <button
        type="button" className={clsx(styles.day, styles.more)} aria-label="More dates"
        {...(monthIn === 'inline' ? { 'aria-expanded': monthOpen } : { 'aria-haspopup': 'dialog' })}
        onClick={() => (monthOpen ? closeMonth() : setMonthOpen(true))}
      >
        <Icon name="calendar" size={20} tone="current" />
        <span>More</span>
      </button>
    </div>
  );

  let times;
  if (busy || (dayBusy && !list.length)) times = <TimesSkeleton />;
  else if (fullyBooked) {
    times = (
      <div className={styles.nothing}>
        <KoottGlass name="fully-booked" size={72} />
        <h2 className={styles.nothingTitle}>{firstName || 'Your therapist'} is fully booked</h2>
        <p className={styles.nothingText}>We&apos;ll WhatsApp you when a time opens.</p>
      </div>
    );
  } else if (list.length) times = <Times list={list} slot={slot} taken={takenHere} onPick={onPick} tz={tz} />;
  else if (error) {
    times = (
      <div className={styles.retry} role="alert">
        <span className={styles.note}>We could not load the free times.</span>
        {onRetry ? <Button kind="secondary" size="sm" onPress={onRetry}>Try again</Button> : null}
      </div>
    );
  } else times = <p className={styles.note}>No free times that day.</p>;

  const body = (
    <>
      {onPlace && place === 'in_person' ? (
        <div className={styles.place}>
          <Icon name="marker-pin-01" size={20} tone="current" />
          <span>
            <span className={styles.placeName}>{placeName}</span>
            <span className={styles.placeNote}>We send the address after you book</span>
          </span>
        </div>
      ) : null}
      {strips}
      {monthIn === 'inline' && monthOpen ? panel : null}
      {times}
      {line && !fullyBooked ? (
        <p className={styles.zoneLine}><Icon name="info-circle" size={16} tone="current" />{line}</p>
      ) : null}
    </>
  );

  return (
    <div className={clsx(styles.picker, className)} data-time-picker="" aria-busy={busy || undefined}>
      {title || onZone ? (
        <div className={styles.head}>
          {title ? <h1 className={styles.title} ref={titleRef} tabIndex={titleRef ? -1 : undefined}>{title}</h1> : <span />}
          {onZone ? <ZoneChip zone={zone} onZone={onZone} /> : null}
        </div>
      ) : null}
      {onPlace ? (
        <Segmented className={styles.places} selectedKey={place} onSelectionChange={(k) => onPlace(String(k))}>
          <SegmentedList aria-label="Where to meet" fullWidth className={styles.track}>
            <Segment id="online" className={styles.segment} thumbClassName={styles.thumb}>Online</Segment>
            <Segment id="in_person" className={styles.segment} thumbClassName={styles.thumb}>In person</Segment>
          </SegmentedList>
          <TabPanel id="online" className={styles.panel}>{place === 'online' ? body : null}</TabPanel>
          <TabPanel id="in_person" className={styles.panel}>{place === 'in_person' ? body : null}</TabPanel>
        </Segmented>
      ) : body}
      {monthIn === 'sheet' ? (
        <Sheet
          isOpen={monthOpen} onOpenChange={(open) => { if (!open) closeMonth(); }} title="Pick a date"
          headEnd={onZone ? <ZoneChip zone={zone} small onZone={() => { closeMonth(); onZone(); }} /> : undefined}
        >
          {panel}
        </Sheet>
      ) : null}
    </div>
  );
}

export default TimePicker;
