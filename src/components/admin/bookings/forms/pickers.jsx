'use client';

import { useEffect, useMemo, useState } from 'react';
import { ComboBox, ComboBoxItem } from '@/components/board/base/combobox/combobox';
import { useDebouncedValue } from '@/components/admin/kit';
import { adminApi } from '@/lib/backendApi';
import { useTherapistList } from '../useTherapistOptions';
import { ErrorText } from './fields';

/**
 * TherapistPicker: type to filter the therapist list (one cached request,
 * shared with the Bookings filter). value / onChange: the therapist's id
 * ('' = none). exclude: an id shown as "(current)" and not pickable.
 */
export function TherapistPicker({ label = 'Therapist', value, onChange, exclude, isRequired, error, hint, autoFocus }) {
  const { options, status } = useTherapistList();
  const items = useMemo(
    () => options.map((o) => ({ ...o, id: o.value, isCurrent: exclude != null && String(exclude) === o.value })),
    [options, exclude],
  );
  return (
    <div className="flex flex-col gap-1">
      <ComboBox
        label={label}
        placeholder={status === 'loading' ? 'Loading therapists…' : 'Search by name or email'}
        isRequired={isRequired}
        isInvalid={Boolean(error)}
        hint={error ? undefined : hint}
        autoFocus={autoFocus}
        defaultItems={items}
        disabledKeys={items.filter((i) => i.isCurrent).map((i) => i.id)}
        selectedKey={value ? String(value) : null}
        onSelectionChange={(key) => onChange?.(key == null ? '' : String(key))}
        emptyMessage={status === 'error' ? 'Couldn’t load the therapists.' : 'No matching therapists'}
      >
        {(item) => (
          <ComboBoxItem id={item.id} textValue={`${item.label} ${item.email}`}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">
                {item.label}
                {item.isCurrent ? ' (current)' : ''}
              </span>
              {item.email ? <span className="truncate text-caption-1-regular text-text-secondary">{item.email}</span> : null}
            </span>
          </ComboBoxItem>
        )}
      </ComboBox>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** A /admin/users row → { id (the client profile id), label, email }. */
export function clientOption(user) {
  const id = user?.profile?.id || user?.client_id || user?.id;
  const first = user?.first_name || user?.profile?.first_name || '';
  const last = user?.last_name || user?.profile?.last_name || '';
  const email = user?.email || user?.user?.email || user?.profile?.email || '';
  const name = `${first} ${last}`.trim();
  return { id: id ? String(id) : '', label: name || email || 'Unknown client', email };
}

// Searches, kept briefly (the admin API is rate limited per person).
const CACHE_MS = 60_000;
const searches = new Map(); // text → { at, promise }

/** Forget cached client searches (tests). */
export function clearClientSearchCache() {
  searches.clear();
}

function searchClients(text) {
  const hit = searches.get(text);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = adminApi.searchClients(text).then((res) => {
    if (res && res.success === false) throw new Error(res.message || 'Couldn’t search clients.');
    const list = res?.data?.users || (Array.isArray(res?.data) ? res.data : []) || [];
    return list.filter((u) => u.role === 'client' || !u.role).map(clientOption).filter((c) => c.id);
  });
  searches.set(text, { at: Date.now(), promise });
  promise.catch(() => {
    if (searches.get(text)?.promise === promise) searches.delete(text);
  });
  return promise;
}

/**
 * ClientPicker: search clients by name or email on the server (debounced
 * 300 ms, light=1, nothing sent until the field is used). value / onChange:
 * the client id; initial { id, label, email } shows a client already set.
 */
export function ClientPicker({ label = 'Client', value, onChange, initial = null, isRequired, error, hint }) {
  const [text, setText] = useState(initial?.label ?? '');
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState({ items: initial ? [initial] : [], loading: false, error: '' });
  const query = useDebouncedValue(text.trim(), 300);

  useEffect(() => {
    if (!touched) return undefined;
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    searchClients(query)
      .then((items) => live && setState({ items, loading: false, error: '' }))
      .catch((e) => live && setState({ items: [], loading: false, error: e?.message || 'Couldn’t search clients.' }));
    return () => {
      live = false;
    };
  }, [query, touched]);

  // Keep the picked client in the list, so the field can show its name.
  const items = useMemo(() => {
    const picked = value ? String(value) : null;
    const list = state.items;
    if (!picked || list.some((i) => i.id === picked)) return list;
    const known = initial && String(initial.id) === picked ? initial : null;
    return known ? [known, ...list] : list;
  }, [state.items, value, initial]);

  return (
    <div className="flex flex-col gap-1">
      <ComboBox
        label={label}
        placeholder="Type a name or email"
        isRequired={isRequired}
        isInvalid={Boolean(error)}
        hint={error ? undefined : hint}
        items={items}
        inputValue={text}
        onInputChange={(t) => {
          setText(t);
          // React Aria writes the picked row's name into the field: not a search.
          const picked = value ? items.find((i) => i.id === String(value)) : null;
          if (!picked || t !== picked.label) setTouched(true);
        }}
        onOpenChange={(open) => {
          if (open) setTouched(true);
        }}
        selectedKey={value ? String(value) : null}
        onSelectionChange={(key) => {
          const picked = key == null ? null : items.find((i) => i.id === String(key));
          onChange?.(key == null ? '' : String(key), picked ?? null);
          if (picked) setText(picked.label);
        }}
        allowsEmptyCollection
        emptyMessage={state.loading ? 'Searching…' : state.error || 'No matching clients'}
      >
        {(item) => (
          <ComboBoxItem id={item.id} textValue={item.label}>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{item.label}</span>
              {item.email ? <span className="truncate text-caption-1-regular text-text-secondary">{item.email}</span> : null}
            </span>
          </ComboBoxItem>
        )}
      </ComboBox>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
