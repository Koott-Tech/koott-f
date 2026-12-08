'use client';

import { Select, SelectItem } from '@/components/board/base/select/select';

/**
 * Column helpers for AdminTable. Each returns a TanStack column def, so they
 * mix freely with hand-written ones. `meta.className` sizes the column
 * (on its <th> and every <td>), and `meta.align: 'end'` right-aligns it.
 */

/** A plain value column. `format(value, row)` renders the cell. */
export function textColumn(key, header, { format, className, id } = {}) {
  return {
    id: id ?? key,
    accessorFn: (row) => row?.[key],
    header,
    cell: ({ getValue, row }) => {
      const value = getValue();
      if (format) return format(value, row.original);
      return value == null || value === '' ? <span className="text-text-tertiary">—</span> : String(value);
    },
    meta: { className },
  };
}

/**
 * An inline-edit select cell (D20 E): picking a value shows it at once,
 * calls `onChange(row, value, previous)`, and offers Undo in a toast for 15 s
 * (useUndoable). If onChange throws, the cell goes back and an error toast
 * shows. Undo calls `inverse(result, row, value, previous)`, or, without
 * one, `onChange(row, previous, value)`.
 *
 *   selectColumn({
 *     key: 'status', header: 'Status',
 *     options: [{ id: 'upcoming', label: 'Upcoming' }, { id: 'no_show', label: 'No-show' }],
 *     onChange: (row, value) => adminApi.setStatus(row.id, value),
 *     inverse: (result, row, value, prev) => adminApi.revertStatus(row.id, prev),
 *   })
 *
 * - `options`: [{ id, label, icon? }] or (row) => that array.
 * - `getValue(row)` / `setValue(row, value) → newRow` for nested fields
 *   (default row[key] and { ...row, [key]: value }).
 * - `isDisabled(row)`, `message(row, value, result)` for the toast,
 *   `placeholder` for rows with no value.
 * The `e` shortcut focuses the active row's first inline-edit cell.
 */
export function selectColumn({
  key,
  id,
  header,
  options,
  onChange,
  inverse,
  getValue,
  setValue,
  isDisabled,
  message,
  placeholder = 'Choose',
  className = 'w-48',
}) {
  const colId = id ?? key;
  const read = getValue ?? ((row) => row?.[key]);
  const edit = {
    id: colId,
    label: typeof header === 'string' ? header : colId,
    getValue: read,
    setValue: setValue ?? ((row, value) => ({ ...row, [key]: value })),
    options,
    onChange,
    inverse,
    message,
    isDisabled,
    placeholder,
  };
  return {
    id: colId,
    accessorFn: read,
    header,
    cell: (ctx) => <InlineSelectCell ctx={ctx} edit={edit} />,
    meta: { className, inlineEdit: edit },
  };
}

export function optionsFor(edit, row) {
  const list = typeof edit.options === 'function' ? edit.options(row) : edit.options;
  return Array.isArray(list) ? list : [];
}

export function optionLabel(edit, row, value) {
  const found = optionsFor(edit, row).find((o) => String(o.id) === String(value));
  return found ? found.label : String(value ?? '');
}

function InlineSelectCell({ ctx, edit }) {
  const row = ctx.row.original;
  const meta = ctx.table.options.meta ?? {};
  const value = edit.getValue(row);
  const options = optionsFor(edit, row);
  const rowLabel = meta.rowLabel?.(row);
  return (
    <div data-inline-edit={edit.id} className="max-w-full">
      <Select
        aria-label={rowLabel ? `${edit.label} for ${rowLabel}` : edit.label}
        size="sm"
        placeholder={edit.placeholder}
        className="w-full"
        isDisabled={edit.isDisabled?.(row) ?? false}
        selectedKey={value == null || value === '' ? null : String(value)}
        onSelectionChange={(next) => {
          if (next == null) return;
          const picked = options.find((o) => String(o.id) === String(next));
          const nextValue = picked ? picked.id : next;
          if (String(nextValue) === String(value)) return;
          meta.runEdit?.(edit, row, nextValue, value);
        }}
      >
        {options.map((o) => (
          <SelectItem key={String(o.id)} id={String(o.id)} textValue={o.label}>
            {o.icon ?? null}
            {o.label}
          </SelectItem>
        ))}
      </Select>
    </div>
  );
}
