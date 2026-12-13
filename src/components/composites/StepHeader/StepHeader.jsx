'use client';

import clsx from 'clsx';
import { IconButton } from '@/components/primitives/IconButton';
import styles from './StepHeader.module.css';

const initialsOf = (name) => String(name || '').split(' ').filter(Boolean).slice(0, 2)
  .map((w) => w[0]).join('').toUpperCase();

/**
 * The top bar of a stepped flow (story 3.3, requirement 2; Figma "Booking Flow"
 * 7858:85649 header; EXPERIENCE › Composites › StepHeader). 56 tall: a round 40 px
 * back button, the person the flow is with in a pill (24 px photo or initials and
 * the name), and a spacer the size of the button so the pill stays centred.
 *
 *   <StepHeader onBack={back} name="Meera Nair" photo={url} />
 *   <StepHeader onBack={back} name="Meera Nair" step={2} steps={5} />   "Step 2 of 5" at the end
 *   <StepHeader onBack={back} />                                         back only (Figma's Review)
 *
 * Booking leaves the step label off (Figma draws none); /kit shows it both ways.
 */
export function StepHeader({ onBack, backLabel = 'Back', name, photo, step, steps, className }) {
  const label = step && steps ? `Step ${step} of ${steps}` : '';
  return (
    <div className={clsx(styles.header, className)} data-step-header="">
      <IconButton icon="chevron-left" aria-label={backLabel} onPress={onBack} className={styles.back} />
      {name ? (
        <span className={styles.pill}>
          {photo
            ? <img className={styles.photo} src={photo} alt="" width={24} height={24} style={{ width: 24, height: 24 }} />
            : <span className={clsx(styles.photo, styles.initials)} aria-hidden="true">{initialsOf(name)}</span>}
          <span className={styles.name}>{name}</span>
        </span>
      ) : <span />}
      {label ? <span className={styles.step}>{label}</span> : <span className={styles.spacer} aria-hidden="true" />}
    </div>
  );
}

export default StepHeader;
