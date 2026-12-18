'use client';

import { useCallback, useState } from 'react';
import { addItem, removeItem, setField, updateItem } from './builderForm';

/**
 * A page builder's draft (story 16.3c): the form, filled from the loaded row
 * when one arrives (`fromRow`, each builder's own mapping), and the edits the
 * section editors make. `newItems[field]` is the empty row a list's Add puts
 * in. Each edit is the old builder's setFormData step, so the form (and the
 * body a save sends) keeps the same keys in the same order.
 */
export default function usePageDraft({ empty, fromRow, initialData, newItems }) {
  const [form, setForm] = useState(() => (initialData ? fromRow(initialData) : empty()));
  // A newly loaded row replaces the form (the old builders' effect on initialData).
  const [loadedRow, setLoadedRow] = useState(initialData);
  if (initialData !== loadedRow) {
    setLoadedRow(initialData);
    if (initialData) setForm(fromRow(initialData));
  }

  const change = useCallback((field, value) => setForm((prev) => setField(prev, field, value)), []);
  const add = useCallback(
    (field) => setForm((prev) => addItem(prev, field, { ...(newItems[field] || { title: '', description: '' }) })),
    [newItems],
  );
  const update = useCallback((field, index, itemField, value) => setForm((prev) => updateItem(prev, field, index, itemField, value)), []);
  const remove = useCallback((field, index) => setForm((prev) => removeItem(prev, field, index)), []);

  return { form, setForm, change, add, update, remove };
}
