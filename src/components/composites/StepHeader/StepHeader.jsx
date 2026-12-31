'use client';

import clsx from 'clsx';
import { IconButton } from '@/components/primitives/IconButton';
import styles from './StepHeader.module.css';

const initialsOf = (name) => String(name || '').split(' ').filter(Boolean).slice(0, 2)
  .map((w) => w[0]).join('').toUpperCase();

/** How far through: the arc grows from the top as `step` changes (Figma 34 round, 2.72 thick). */
function StepRing({ step, steps }) {
  const r = 15.64;
  const round = 2 * Math.PI * r;
  return (
    <span className={styles.ring}>
      <svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="17" cy="17" r={r} />
        <circle className={styles.arc} cx="17" cy="17" r={r} strokeDasharray={round} strokeDashoffset={round * (1 - step / steps)} />
      </svg>
      <span className={styles.count} aria-hidden="true">{step}/{steps}</span>
      <span className={styles.sr}>{`Step ${step} of ${steps}`}</span>
    </span>
  );
}

/**
 * The top bar of a stepped flow (31 Dec design, Figma 10901:6990). 56 tall: a round 40 px
 * back button, the person the flow is with (28 px photo or initials and the name), and
 * the step ring at the end. Without a step a spacer keeps the name centred. The bar stays
 * mounted from step to step, so only the ring moves.
 *
 *   <StepHeader onBack={back} name="Meera Nair" photo={url} />
 *   <StepHeader onBack={back} name="Meera Nair" step={2} steps={3} />   the ring, "2/3"
 *   <StepHeader onBack={back} />                                         back only
 */
export function StepHeader({ onBack, backLabel = 'Back', name, photo, step, steps, className }) {
  return (
    <div className={clsx(styles.header, className)} data-step-header="">
      <IconButton icon="chevron-left" aria-label={backLabel} onPress={onBack} className={styles.back} />
      {name ? (
        <span className={styles.who}>
          {photo
            ? <img className={styles.photo} src={photo} alt="" width={28} height={28} style={{ width: 28, height: 28 }} />
            : <span className={clsx(styles.photo, styles.initials)} aria-hidden="true">{initialsOf(name)}</span>}
          <span className={styles.name}>{name}</span>
        </span>
      ) : <span />}
      {step && steps ? <StepRing step={step} steps={steps} /> : <span className={styles.spacer} aria-hidden="true" />}
    </div>
  );
}

export default StepHeader;
