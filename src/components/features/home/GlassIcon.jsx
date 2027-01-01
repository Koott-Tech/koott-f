/**
 * A Koott glass icon (Figma "Koott glass / …", 31 Dec): one solid object with a
 * pale glass accent, in a square of `size`. A few are drawn a little past their
 * square; BLEED is how far on each side (% of the square), as Figma places them.
 * Decorative: the words beside it carry the meaning.
 *
 *   <GlassIcon name="private" size="34px" />
 */

import Image from 'next/image';

/** name → [left, right, bottom] bleed; the top never bleeds. */
const BLEED = {
  verified: [2.34, 2.34, 6.4],
  private: [0, 0, 5.78],
  language: [2.34, 0.31, 0],
  individual: [0.78, 0.31, 2.83],
  couple: [1.97, 0, 0.63],
  'sexual-health': [2.03, 0.37, 0],
  psychiatry: [0, 0, 4.06],
  'child-and-teen': [0.66, 4.28, 2.19],
  parenting: [3.13, 1.72, 2.97],
  'elderly-care': [0, 0, 0.16],
  assessment: [0, 0, 3.28],
};
/** Booking has these four too, exported at another size with other edges. */
const AT_HOME = new Set(['private', 'individual', 'couple', 'psychiatry']);
export const glassFile = (name) => `glass-${name}${AT_HOME.has(name) ? '-home' : ''}.svg`;
export const GLASS_ICONS = Object.keys(BLEED);

export default function GlassIcon({ name, size = '30px' }) {
  const [left, right, bottom] = BLEED[name];
  return (
    <span style={{ position: 'relative', display: 'block', flex: 'none', width: size, height: size }} aria-hidden="true">
      <Image
        src={`/design/koott/${glassFile(name)}`}
        alt=""
        width={34}
        height={34}
        unoptimized
        style={{ position: 'absolute', top: 0, left: `${-left}%`, width: `${100 + left + right}%`, height: `${100 + bottom}%`, maxWidth: 'none' }}
      />
    </span>
  );
}
