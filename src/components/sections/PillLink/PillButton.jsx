'use client';

/**
 * PillButton (sections, story 6.3): PillLink's pill as a button, for what
 * happens in place ("View open roles", "Request to join"). react-aria Button:
 * `onPress`, `isDisabled`, `type`.
 *
 *   <PillButton full size="lg" onPress={join}>Request to join</PillButton>
 */
import { Button as AriaButton } from 'react-aria-components';
import { pillClass } from './PillLink';

export function PillButton({ tone = 'dark', fill = false, size, full = false, className, children, ...rest }) {
  return <AriaButton type="button" className={pillClass({ tone, fill, size, full, className })} {...rest}>{children}</AriaButton>;
}

export default PillButton;
