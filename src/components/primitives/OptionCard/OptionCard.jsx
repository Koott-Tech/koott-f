'use client';

import clsx from 'clsx';
import { RadioButton, RadioField, RadioGroup } from 'react-aria-components';
import { FieldDescription, FieldErrorText, FieldLabel } from '../Field';
import { Icon } from '../Icon';
import styles from './OptionCard.module.css';

export const OPTION_LAYOUTS = ['list', 'grid', 'days'];

/**
 * A group of selectable cards (story 1.4; react-aria `RadioGroup`): session
 * type, plan, day and slot. One Tab stop; the arrow keys move the choice.
 *
 *   <OptionGroup label="Day" layout="days" value={day} onChange={setDay}>
 *     <OptionCard value="fri" title="11" description="Fri" />
 *     <OptionCard value="sun" title="13" description="Sun" full />
 *   </OptionGroup>
 *
 * Props: `label` (visible; or `aria-label`), `layout` (list: one column ·
 * grid: two columns · days: four columns), `value` / `defaultValue` /
 * `onChange(value)`, `isDisabled`, `description`, `errorMessage` + `isInvalid`.
 */
export function OptionGroup({ label, layout = 'list', description, errorMessage, isInvalid, children, className, ...rest }) {
  return (
    <RadioGroup
      className={clsx(styles.group, className)}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      validationBehavior="aria"
      {...rest}
    >
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <div className={clsx(styles.options, styles[layout])}>{children}</div>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
    </RadioGroup>
  );
}

/**
 * One card in an OptionGroup (DESIGN.md › Option card).
 * - Rest: white with a 1px inset ring, radius 12, padding 16.
 * - Selected: the selected gradient with a 1.5px brand ring, plus a check
 *   icon and a SemiBold title, so the state never rests on the ring (CX-2).
 * - Disabled: the quiet fill and disabled text; `full` also hangs a "Full"
 *   pill off the bottom edge (a day or slot with no room).
 *
 * Props: `value` (required), `title`, `description`, `icon` (an Icon name,
 * in a 40 brand-soft tile), children (extra content under the text),
 * `isDisabled`, `full`, `fullText` ("Full"); `previewState="focus"` for the
 * kit page only.
 */
export function OptionCard({ value, title, description, icon, children, isDisabled = false, full = false, fullText = 'Full', previewState, className }) {
  return (
    <RadioField value={value} isDisabled={isDisabled || full} className={styles.field}>
      <RadioButton
        className={clsx(styles.card, full && styles.isFull, className)}
        {...(previewState ? { 'data-preview': previewState } : {})}
      >
        {({ isSelected }) => (
          <>
            {icon ? (
              <span className={styles.iconTile}>
                <Icon name={icon} size={20} tone="current" />
              </span>
            ) : null}
            <span className={styles.text}>
              {title ? <span className={styles.title}>{title}</span> : null}
              {description ? <span className={styles.description}>{description}</span> : null}
              {children}
            </span>
            {isSelected ? <Icon name="check" size={16} tone="current" className={styles.check} /> : null}
            {full ? <span className={styles.full}>{fullText}</span> : null}
          </>
        )}
      </RadioButton>
    </RadioField>
  );
}

export default OptionCard;
