'use client';

/**
 * RangePresetPicker: the finance and psychologist pages' date-range picker on
 * BoardUI parts (story 16.2), replacing components/ui/date-range-picker.
 *
 *   <RangePresetPicker selectedRange={range} onSelect={setRange} presetTimezone="ist" />
 *
 * It keeps that picker's behaviour, which BoardUI's DateRangePicker does not
 * have (its presets are Last week / Last year / All time, in the browser's
 * time zone, and it always waits for Apply):
 * - the same presets, worked out in India time (lib/istRangePresets.js); a
 *   preset applies at once; "All" sends { all: true };
 * - picking two days applies at once ({ from, to }: local midnights, as
 *   before); a month or a year from the selects marks that whole month, and
 *   Apply sends it; Cancel puts the shown range back (and calls onCancel);
 * - the trigger reads "All dates", "MMM d, yyyy - MMM d, yyyy" or "Select date
 *   range".
 * The look is BoardUI's: its trigger, popover surface, month panel and day
 * cells (board/base/date-picker/shared), Buttons and the kit's field style.
 */
import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarDate } from '@internationalized/date';
import { Dialog, DialogTrigger, Popover, RangeCalendar, Button as AriaButton } from 'react-aria-components';
import { RiCalendarLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { MonthPanel, popoverClassName, triggerButtonClassName } from '@/components/board/base/date-picker/shared';
import { FIELD_SM } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';
import { RANGE_PRESETS, normalizeRange, orderRange, presetRange } from '@/lib/istRangePresets';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const toCalendarDate = (d) => (d ? new CalendarDate(d.getFullYear(), d.getMonth() + 1, d.getDate()) : null);
const fromCalendarDate = (c) => new Date(c.year, c.month - 1, c.day);
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

function rangeText(range) {
  try {
    if (range.from && range.to) return `${format(range.from, 'MMM d, yyyy')} - ${format(range.to, 'MMM d, yyyy')}`;
    if (range.from) return `${format(range.from, 'MMM d, yyyy')} - ...`;
  } catch (error) {
    console.error('Error formatting date range:', error);
  }
  return 'Select date range';
}

/**
 * @param {'ist' | 'utc'} [presetTimezone] — default `ist` (Asia/Kolkata) matches the India listings; pass `utc` only for explicit UTC aggregates.
 */
export default function RangePresetPicker({ selectedRange, onSelect, onCancel, presetTimezone = 'ist', className }) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempRange, setTempRange] = useState(() => normalizeRange(selectedRange));
  const [currentMonth, setCurrentMonth] = useState(() => normalizeRange(selectedRange).from || new Date());
  const triggerRef = useRef(null);

  useEffect(() => {
    if (selectedRange?.all) {
      setTempRange({ from: null, to: null });
      return;
    }
    const normalized = normalizeRange(selectedRange);
    setTempRange(normalized);
    if (normalized.from) setCurrentMonth(normalized.from);
  }, [selectedRange]);

  const choosePreset = (value) => {
    const r = presetRange(value, { presetTimezone });
    if (!r) return;
    if (r.all) {
      onSelect({ all: true });
      setIsOpen(false);
      return;
    }
    // Commit at once so the page (e.g. the finance dashboard) refetches.
    const normalized = normalizeRange(r);
    setTempRange(normalized);
    if (normalized.from && normalized.to) {
      onSelect(orderRange(normalized.from, normalized.to));
      setIsOpen(false);
    }
  };

  const pickDays = (value) => {
    if (!value?.start || !value?.end) return;
    const { from, to } = orderRange(fromCalendarDate(value.start), fromCalendarDate(value.end));
    setTempRange({ from, to });
    onSelect({ from, to });
    setIsOpen(false);
  };

  const apply = () => {
    if (tempRange.from && tempRange.to) {
      onSelect(orderRange(tempRange.from, tempRange.to));
      setIsOpen(false);
    }
  };
  const cancel = () => {
    setTempRange(normalizeRange(selectedRange));
    setIsOpen(false);
    onCancel?.();
  };
  const showMonth = (d) => {
    setCurrentMonth(d);
    setTempRange({ from: startOfMonth(d), to: endOfMonth(d) });
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear + 10 - 2025 + 1 }, (_, i) => 2025 + i);
  const triggerText = selectedRange?.all ? 'All dates' : rangeText(isOpen ? tempRange : normalizeRange(selectedRange));
  const calendarValue = tempRange.from && tempRange.to ? { start: toCalendarDate(tempRange.from), end: toCalendarDate(tempRange.to) } : null;

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <AriaButton ref={triggerRef} className={cx(triggerButtonClassName, 'min-w-0 max-w-full justify-start sm:min-w-[280px]', className)}>
        <RiCalendarLine className="size-5 shrink-0 text-foreground-icon-primary" aria-hidden />
        <span className={cx('truncate px-1 text-body-medium', !selectedRange?.all && !tempRange.from ? 'text-text-secondary' : 'text-text-primary')}>{triggerText}</span>
      </AriaButton>
      <Popover triggerRef={triggerRef} placement="bottom start" offset={4} className={cx(popoverClassName, 'max-h-[min(600px,85vh)] max-w-[calc(100vw-16px)] overflow-y-auto')}>
        <Dialog aria-label="Date range" className="outline-none">
          <div className="flex flex-col sm:flex-row">
            <div className="flex shrink-0 flex-row flex-wrap gap-1 border-b border-separator-border p-3 sm:w-40 sm:flex-col sm:flex-nowrap sm:border-e sm:border-b-0">
              {RANGE_PRESETS.map((item, i) => (item.separator
                ? <div key={`sep-${i}`} aria-hidden className="hidden h-px bg-separator-border sm:my-1 sm:block" />
                : (
                  <button
                    key={item.value} type="button" onClick={() => choosePreset(item.value)}
                    className="rounded-2lg px-2 py-1.5 text-start text-body-medium text-text-primary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    {item.label}
                  </button>
                )))}
            </div>
            <div className="flex flex-col gap-3 p-3">
              <div className="flex items-center justify-center gap-2">
                <select aria-label="Month" value={currentMonth.getMonth()} onChange={(e) => showMonth(new Date(currentMonth.getFullYear(), Number(e.target.value), 1))} className={FIELD_SM}>
                  {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
                </select>
                <select aria-label="Year" value={currentMonth.getFullYear()} onChange={(e) => showMonth(new Date(Number(e.target.value), currentMonth.getMonth(), 1))} className={FIELD_SM}>
                  {(years.includes(currentMonth.getFullYear()) ? years : [currentMonth.getFullYear(), ...years]).map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <RangeCalendar
                aria-label="Date range"
                value={calendarValue}
                onChange={pickDays}
                focusedValue={toCalendarDate(currentMonth)}
                onFocusChange={(d) => setCurrentMonth(fromCalendarDate(d))}
              >
                <MonthPanel offset={0} showPrev showNext />
              </RangeCalendar>
              <p className="text-body-regular text-text-secondary">{selectedRange?.all ? 'All dates (no range filter)' : rangeText(tempRange)}</p>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={cancel}>Cancel</Button>
                <Button onClick={apply} disabled={!tempRange.from || !tempRange.to}>Apply</Button>
              </div>
            </div>
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
