import Image from 'next/image';
import clsx from 'clsx';

/* What each picture's file adds around its square: its soft shadow, as Figma exports it,
   in hundredths of the square. [top, right, bottom, left] */
export const GLASS = {
  individual: [0, 0.31, 2.83, 0.78],
  couple: [0, 0, 0.63, 1.97],
  psychiatry: [0, 0, 4.06, 0],
  refund: [0, 0, 0, 0],
  private: [0.41, 0, 13.92, 1.62],
  'fully-booked': [0, 3.39, 7.92, 4.47],
  card: [0, 4.32, 3.39, 7.6],
  time: [0, 1.35, 9.45, 4.47],
  coupon: [0, 1.56, 5.31, 2.08],
};

/**
 * One of Figma's "Koott glass" pictures (1 Jan 2027 design), decoration only. `size` is its
 * square, 36 to 72: 48 on a card, 56 in a sheet, 72 on an empty page. The shadow lies
 * outside the square, as drawn.
 *
 *   <KoottGlass name="refund" size={52} />
 */
export function KoottGlass({ name, size = 48, className, priority = false }) {
  const [top, right, bottom, left] = GLASS[name].map((n) => (n * size) / 100);
  const width = size + left + right;
  const height = size + top + bottom;
  return (
    <span
      className={clsx(className)} data-glass={name} aria-hidden="true"
      style={{ position: 'relative', display: 'block', flex: 'none', width: size, height: size }}
    >
      <Image
        src={`/design/koott/glass-${name}.svg`} alt="" width={Math.round(width)} height={Math.round(height)} unoptimized priority={priority}
        style={{ position: 'absolute', top: -top, left: -left, width, height, maxWidth: 'none' }}
      />
    </span>
  );
}

export default KoottGlass;
