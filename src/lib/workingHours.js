/**
 * A therapist's working hours of one day (story 5.6). koott-b shows them without the booked and
 * blocked ones, so a page never sends that list back: it sends what was changed.
 */

/** One hour as HH:MM, however it was stored ("9:00 AM", "09:00:00"), or null. */
export const hourOf = (timeStr) => {
  if (!timeStr) return null;

  const time = String(timeStr).trim();

  // If already in 24-hour format (HH:MM), return as-is
  const hhmmMatch = time.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmmMatch) {
    const hours = hhmmMatch[1].padStart(2, '0');
    const minutes = hhmmMatch[2];
    return `${hours}:${minutes}`;
  }

  // If in 12-hour format (e.g., "2:30 PM" or "2:30PM")
  const ampmMatch = time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const period = ampmMatch[3].toUpperCase();

    if (period === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period === 'AM' && hours === 12) {
      hours = 0;
    }

    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }

  // Try to extract HH:MM from any string
  const extractMatch = time.match(/(\d{1,2}):(\d{2})/);
  if (extractMatch) {
    const hours = extractMatch[1].padStart(2, '0');
    const minutes = extractMatch[2];
    return `${hours}:${minutes}`;
  }

  return null;
};

/** A day's hours as HH:MM, each once, in order. */
export const hoursOf = (slots) => [...new Set((slots || []).map(hourOf).filter(Boolean))].sort();

/** What changed between the hours shown and the hours chosen: { add, remove }. */
export function hourChanges(shown, chosen) {
  const before = hoursOf(shown);
  const after = hoursOf(chosen);
  return { add: after.filter((h) => !before.includes(h)), remove: before.filter((h) => !after.includes(h)) };
}
