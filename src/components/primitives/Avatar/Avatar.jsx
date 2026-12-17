import clsx from 'clsx';
import styles from './Avatar.module.css';

export const AVATAR_SIZES = [24, 32, 40, 44, 48, 56, 60, 64];

/** "Asha Menon" → "AM"; one word → its first letter. */
export function initialsOf(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

/**
 * A round photo, or the person's initials (story 1.3).
 *
 *   <Avatar name="Asha Menon" size={44} />
 *   <Avatar name="Dr Irene Cherian" src="/photos/irene.jpg" size={64} />
 *   <Avatar name="Asha Menon" decorative />   next to the name already written out
 *
 * Sizes 24, 32, 40, 44, 48, 56, 60, 64; a 3px quiet ring from 40 up (40: Refund details'
 * session card, story 3.9; Figma 8063:4682. 60: who you are on Account, story 3.5; Figma
 * 8055:4163, which draws no ring, so Account turns it off).
 */
export function Avatar({ name, src, size = 44, decorative = false, className }) {
  if (!AVATAR_SIZES.includes(size)) throw new Error(`Avatar: size ${size} is not one of ${AVATAR_SIZES.join(', ')}`);
  const classes = clsx(styles.avatar, styles[`s${size}`], size >= 40 && styles.ring, className);
  if (src) {
    return (
      <span className={classes}>
        <img src={src} alt={decorative ? '' : name} width={size} height={size} style={{ width: size, height: size }} className={styles.img} />
      </span>
    );
  }
  const a11y = decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name };
  return (
    <span className={classes} {...a11y}>
      <span aria-hidden="true">{initialsOf(name)}</span>
    </span>
  );
}

export default Avatar;
