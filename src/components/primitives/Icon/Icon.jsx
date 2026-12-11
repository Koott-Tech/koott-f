import clsx from 'clsx';
import { ICONS } from './icons';
import styles from './Icon.module.css';

/** The three sizes DESIGN.md allows: 16 in small buttons and chips, 20 in buttons and rows, 24 standalone. */
export const ICON_SIZES = [16, 20, 24];
/** Colour roles (icon-*); `current` takes the colour of the text around it (inside a button or pill). */
export const ICON_TONES = ['default', 'muted', 'brand', 'on-brand', 'current'];

/**
 * One icon from the Untitled UI Line set (story 1.3).
 *
 *   <Icon name="calendar" />                         decorative: aria-hidden
 *   <Icon name="shield-tick" size={24} tone="brand" label="Private and secure" />   meaningful: role="img"
 */
export function Icon({ name, size = 20, tone = 'default', label, className, ...rest }) {
  const Glyph = ICONS[name];
  if (!Glyph) throw new Error(`Icon: no icon named "${name}" (add it to components/primitives/Icon/icons.js)`);
  if (!ICON_SIZES.includes(size)) throw new Error(`Icon: size ${size} is not one of ${ICON_SIZES.join(', ')}`);
  const a11y = label ? { role: 'img', 'aria-label': label, 'aria-hidden': undefined } : { 'aria-hidden': true, focusable: 'false' };
  return (
    <Glyph
      size={size}
      color="currentColor"
      className={clsx(styles.icon, styles[`tone-${tone}`], className)}
      data-icon={name}
      {...a11y}
      {...rest}
    />
  );
}

export default Icon;
