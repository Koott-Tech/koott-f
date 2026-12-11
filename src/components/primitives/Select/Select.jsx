'use client';

import clsx from 'clsx';
import { useContext } from 'react';
import {
  Button as AriaButton,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectStateContext,
  SelectValue,
} from 'react-aria-components';
import { useMinWidth } from '@/lib/useMinWidth';
import { FieldDescription, FieldErrorText, FieldLabel, fieldStyles } from '../Field';
import { Icon } from '../Icon';
import { SheetSurface } from '../Sheet/Sheet';
import styles from './Select.module.css';

/** One option row: a check marks the chosen one (CX-2). */
export function SelectItem({ id, textValue, children, className, ...rest }) {
  return (
    <ListBoxItem
      id={id}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      className={clsx(styles.item, className)}
      {...rest}
    >
      {({ isSelected }) => (
        <>
          <span className={styles.itemText}>{children}</span>
          {isSelected ? <Icon name="check" size={20} tone="brand" /> : null}
        </>
      )}
    </ListBoxItem>
  );
}

function Options({ items, children }) {
  if (items) {
    return (
      <ListBox className={styles.list} items={items}>
        {(item) => <SelectItem id={item.id} textValue={item.label}>{item.label}</SelectItem>}
      </ListBox>
    );
  }
  return <ListBox className={styles.list}>{children}</ListBox>;
}

/**
 * Phones: the list in the shared sheet, opened and closed by the Select's own
 * state; there is none in that hidden render. react-aria builds the Select's option list from a hidden render of
 * its children, where only collection-aware parts (Popover, ListBox) show
 * their content; the never-open Popover is there for that render and draws
 * nothing on the page.
 */
function SheetList({ title, items, children }) {
  // The Select's own state (not an outer sheet's trigger state: a Select can sit in a Sheet).
  const state = useContext(SelectStateContext);
  return (
    <>
      <Popover isOpen={false}>
        <Options items={items}>{children}</Options>
      </Popover>
      <SheetSurface isOpen={Boolean(state?.isOpen)} onClose={() => state?.close()} title={title} bodyClassName={styles.sheetBody}>
        <Options items={items}>{children}</Options>
      </SheetSurface>
    </>
  );
}

/**
 * A choice from a list (story 1.4; react-aria `Select`). Looks like Input with
 * a 20px chevron. Under 600 the list opens in a bottom sheet; from 600 in a
 * popover under the field. Both move with the arrow keys and choose with
 * Enter; typing a letter jumps to it.
 *
 *   <Select label="Language" items={[{ id: 'ml', label: 'Malayalam' }, { id: 'en', label: 'English' }]}
 *           selectedKey={lang} onSelectionChange={setLang} />
 *   <Select label="City"><SelectItem id="kzd">Kozhikode</SelectItem>…</Select>
 *
 * Props: `label` (visible; or `aria-label` when a visible label sits
 * elsewhere), `items` ({ id, label }[]) or SelectItem children, `placeholder`,
 * `selectedKey` / `defaultSelectedKey` / `onSelectionChange(key)`,
 * `description`, `errorMessage` + `isInvalid`, `isDisabled`, `valueText(item)`
 * (what the closed field shows, e.g. "+91" for "India +91"), `inputRef` (the
 * trigger button); `previewState="focus"` for the kit page only.
 *
 * The phone sheet list does not count as a Sheet for EX-5: a Select inside a
 * sheet opens its list over that sheet rather than closing it.
 */
export function Select({
  label,
  items,
  children,
  placeholder = 'Choose one',
  description,
  errorMessage,
  isInvalid,
  valueText,
  inputRef,
  previewState,
  className,
  triggerClassName,
  ...rest
}) {
  const wide = useMinWidth(600);
  const title = label ?? rest['aria-label'];
  return (
    <AriaSelect
      className={clsx(fieldStyles.field, styles.select, className)}
      placeholder={placeholder}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      validationBehavior="aria"
      {...rest}
    >
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <AriaButton
        ref={inputRef}
        className={clsx(fieldStyles.control, styles.trigger, triggerClassName)}
        {...(previewState ? { 'data-preview': previewState } : {})}
      >
        <SelectValue className={styles.value}>
          {({ selectedItem, defaultChildren }) =>
            selectedItem && valueText ? valueText(selectedItem) : defaultChildren}
        </SelectValue>
        <Icon name="chevron-down" size={20} className={styles.chevron} />
      </AriaButton>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
      {wide ? (
        <Popover className={styles.popover} offset={8} data-testid="select-popover">
          <Options items={items}>{children}</Options>
        </Popover>
      ) : (
        <SheetList title={title} items={items}>{children}</SheetList>
      )}
    </AriaSelect>
  );
}

export default Select;
