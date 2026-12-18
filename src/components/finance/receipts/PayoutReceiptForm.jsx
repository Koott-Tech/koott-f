'use client';

/**
 * Finance → Receipts: the payout receipt's form (its number, date and TDS, the
 * recipient, the therapist and up to six session rows, and the totals).
 * Moved out of app/finance/receipts/page.js and onto BoardUI parts in story
 * 16.2; same fields, maths and words. The custom session types are read and
 * written by the page (readSessionTypes / saveSessionTypes).
 */
import { useEffect, useState } from 'react';
import { RiAddLine, RiCalendarLine, RiDeleteBinLine, RiFileTextLine, RiMailLine, RiRefreshLine, RiSaveLine, RiUserLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Spinner } from '@/components/board/base/spinner/spinner';
import { CARD_P, CARD_TITLE, INPUT, LABEL_CLASS, SUMMARY } from './receiptUi';
import {
  fmtReceipt,
  payoutReceiptDateStr,
  normalizeDoctorRecipient,
  DEFAULT_PAYOUT_RECEIPT_TYPES,
} from '@/lib/payoutReceipt';

export function RecipientPicker({
  doctors,
  savedRecipients,
  selectedEmail,
  onSelectRecipient,
  onAddRecipient,
  loadingDoctors,
  calculatingSessions,
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const doctorRecipients = (doctors || []).map(normalizeDoctorRecipient).filter(r => r.email);
  const operationalRecipients = (savedRecipients || []).map(r => ({
    id: `saved:${r.email}`,
    type: 'saved',
    name: r.name || r.email,
    email: r.email,
    designation: r.designation || '',
    location: r.location || '',
  })).filter(r => r.email);
  const allRecipients = [...doctorRecipients, ...operationalRecipients];
  const selectedRecipient = allRecipients.find(r => r.email === selectedEmail);

  const handleSelect = (value) => {
    const selected = allRecipients.find(r => r.email === value);
    if (selected) onSelectRecipient(selected);
  };

  const saveRecipient = () => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      alert('Please enter a valid email to save.');
      return;
    }
    const recipient = { name: name.trim() || cleanEmail, email: cleanEmail };
    onAddRecipient(recipient);
    onSelectRecipient({ ...recipient, type: 'saved' });
    setName('');
    setEmail('');
  };

  return (
    <div className={CARD_P}>
      <div className={CARD_TITLE}>
        <RiMailLine className="size-4 text-accent-700" aria-hidden /> Send Receipt To
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={LABEL_CLASS}>Therapist / saved email</label>
          <div className="flex gap-2">
            <select aria-label="Therapist / saved email"
              className={INPUT}
              value={selectedEmail || ''}
              disabled={calculatingSessions}
              onChange={e => handleSelect(e.target.value)}
            >
              <option value="">
                {calculatingSessions ? 'Calculating completed sessions…' : (loadingDoctors ? 'Loading doctors…' : 'Select recipient email')}
              </option>
              {doctorRecipients.length > 0 && (
                <optgroup label="Current therapists">
                  {doctorRecipients.map(r => (
                    <option key={r.id} value={r.email}>
                      {r.name} — {r.email}
                    </option>
                  ))}
                </optgroup>
              )}
              {operationalRecipients.length > 0 && (
                <optgroup label="Saved operational emails">
                  {operationalRecipients.map(r => (
                    <option key={r.id} value={r.email}>
                      {r.name} — {r.email}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <Button
              variant="secondary"
              className="shrink-0"
              onClick={() => selectedRecipient && onSelectRecipient(selectedRecipient)}
              disabled={!selectedRecipient || calculatingSessions}
            >
              Recalculate
            </Button>
          </div>
        </div>
        <div className={`flex items-center gap-2 rounded-lg p-3 text-caption-1-regular ${calculatingSessions ? 'bg-notification-information-background text-notification-information-foreground' : 'bg-background-secondary-default text-text-secondary'}`}>
          {calculatingSessions && <Spinner size="sm" aria-hidden />}
          <span>
            {calculatingSessions
              ? 'Calculating completed unpaid sessions for this receipt...'
              : 'Select a doctor to fill the therapist name/email, or save an operations email for repeated use.'}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Save new name</label>
          <input aria-label="Save new name"
            className={INPUT}
            placeholder="Operations / accounts name"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <label className={LABEL_CLASS}>Save new email</label>
          <input aria-label="Save new email"
            className={INPUT}
            type="email"
            placeholder="accounts@koott.in"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
        </div>
        <Button variant="secondary" leadingIcon={RiAddLine} onClick={saveRecipient}>
          Save
        </Button>
      </div>
    </div>
  );
}

export default function PayoutReceiptForm({
  data,
  onChange,
  onSaveDraft,
  saved,
  doctors,
  savedRecipients,
  onSelectRecipient,
  onAddRecipient,
  onGenerateReceiptNo,
  loadingDoctors,
  calculatingSessions,
  readSessionTypes,
  saveSessionTypes,
}) {
  const [customTypes, setCustomTypes] = useState([]);

  useEffect(() => {
    try {
      const savedTypes = readSessionTypes();
      if (Array.isArray(savedTypes)) setCustomTypes(savedTypes);
    } catch (e) {
      console.error('Error loading payout receipt custom types', e);
    }
  }, [readSessionTypes]);

  const handleSaveCustomType = (val) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const allTypes = [...DEFAULT_PAYOUT_RECEIPT_TYPES, ...customTypes];
    if (!allTypes.includes(trimmed)) {
      const updated = [...customTypes, trimmed];
      setCustomTypes(updated);
      saveSessionTypes(updated);
    }
  };

  const updateField = (key, value) => onChange({ ...data, [key]: value });

  const updateRow = (idx, key, value) => {
    const rows = data.rows.map((row, i) => {
      if (i !== idx) return row;
      const next = { ...row, [key]: value };
      if (key === 'number' || key === 'unitPrice') {
        const count = parseFloat(key === 'number' ? value : next.number) || 0;
        const rate = parseFloat(key === 'unitPrice' ? value : next.unitPrice) || 0;
        next.amount = count > 0 && rate > 0 ? String(count * rate) : '';
      }
      return next;
    });
    onChange({ ...data, rows });
  };

  const addRow = () => {
    if ((data.rows || []).length >= 6) return;
    onChange({
      ...data,
      rows: [...data.rows, { type: '', number: '', unitPrice: '', amount: '' }],
    });
  };

  const removeRow = (idx) => {
    onChange({ ...data, rows: data.rows.filter((_, i) => i !== idx) });
  };

  const subtotal = data.rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
  const tdsPercent = parseFloat(data.tdsPercent);
  const safeTdsPercent = Number.isFinite(tdsPercent) ? tdsPercent : 10;
  const tds = subtotal * (safeTdsPercent / 100);
  const grandTotal = subtotal - tds;

  return (
    <div className="space-y-5">
      <div className={CARD_P}>
        <div className={CARD_TITLE}>
          <RiFileTextLine className="size-4 text-accent-700" aria-hidden /> Receipt Details
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={LABEL_CLASS}>Receipt No</label>
            <div className="flex gap-2">
              <input aria-label="Receipt No"
                className={INPUT}
                placeholder="Auto-generated"
                value={data.receiptNo}
                onChange={e => updateField('receiptNo', e.target.value)}
              />
              <Button variant="secondary" iconOnly leadingIcon={RiRefreshLine} onClick={onGenerateReceiptNo} title="Generate receipt number" aria-label="Generate receipt number" />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Date</label>
            <input aria-label="Date"
              type="date"
              className={INPUT}
              value={data.dateRaw}
              onChange={e => {
                const d = new Date(e.target.value);
                onChange({
                  ...data,
                  dateRaw: e.target.value,
                  date: isNaN(d) ? '' : payoutReceiptDateStr(d),
                });
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>TDS %</label>
            <input aria-label="TDS %"
              type="number"
              min="0"
              className={INPUT}
              value={data.tdsPercent}
              onChange={e => updateField('tdsPercent', e.target.value)}
            />
          </div>
        </div>
      </div>

      <RecipientPicker
        doctors={doctors}
        savedRecipients={savedRecipients}
        selectedEmail={data.recipientEmail || data.email}
        onSelectRecipient={onSelectRecipient}
        onAddRecipient={onAddRecipient}
        loadingDoctors={loadingDoctors}
        calculatingSessions={calculatingSessions}
      />

      <div className={CARD_P}>
        <div className={CARD_TITLE}>
          <RiUserLine className="size-4 text-accent-700" aria-hidden /> Therapist Details
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={LABEL_CLASS}>Name</label>
            <input aria-label="Name"
              className={INPUT}
              placeholder="Dr. Thaniya K Leela"
              value={data.name}
              onChange={e => updateField('name', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Designation</label>
            <input aria-label="Designation"
              className={INPUT}
              placeholder="Consultant Psychologist"
              value={data.designation}
              onChange={e => updateField('designation', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Location</label>
            <input aria-label="Location"
              className={INPUT}
              placeholder="Calicut, India"
              value={data.location}
              onChange={e => updateField('location', e.target.value)}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Email</label>
            <input aria-label="Email"
              className={INPUT}
              placeholder="name.koott@gmail.com"
              value={data.email}
              onChange={e => onChange({ ...data, email: e.target.value, recipientEmail: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className={CARD_P}>
        <div className={CARD_TITLE}>
          <RiCalendarLine className="size-4 text-accent-700" aria-hidden /> Session Rows
        </div>
        <div className="space-y-3">
          {data.rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-5">
                <label className={LABEL_CLASS}>Type of Sessions</label>
                <input aria-label="Type of Sessions"
                  className={INPUT}
                  placeholder="Select or type new..."
                  list="payoutReceiptTypes"
                  value={row.type}
                  onChange={e => updateRow(idx, 'type', e.target.value)}
                  onBlur={e => handleSaveCustomType(e.target.value)}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className={LABEL_CLASS}>Number</label>
                <input aria-label="Number"
                  type="number"
                  min="0"
                  className={INPUT}
                  value={row.number}
                  onChange={e => updateRow(idx, 'number', e.target.value)}
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label className={LABEL_CLASS}>Unit Price</label>
                <input aria-label="Unit Price"
                  type="number"
                  min="0"
                  className={INPUT}
                  value={row.unitPrice}
                  onChange={e => updateRow(idx, 'unitPrice', e.target.value)}
                />
              </div>
              <div className="col-span-3 sm:col-span-2">
                <label className={LABEL_CLASS}>Amount</label>
                <input aria-label="Amount"
                  type="number"
                  min="0"
                  className={INPUT}
                  value={row.amount}
                  onChange={e => updateRow(idx, 'amount', e.target.value)}
                />
              </div>
              <div className="col-span-1 flex justify-center pb-1">
                {data.rows.length > 1 && (
                  <Button variant="ghost" size="small" iconOnly leadingIcon={RiDeleteBinLine} onClick={() => removeRow(idx)} title="Remove row" aria-label="Remove row" className="text-text-destructive" />
                )}
              </div>
            </div>
          ))}
          <datalist id="payoutReceiptTypes">
            {[...DEFAULT_PAYOUT_RECEIPT_TYPES, ...customTypes].map(t => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="small" leadingIcon={RiAddLine} onClick={addRow} disabled={(data.rows || []).length >= 6}>
            Add Session Row
          </Button>
          <span className="text-caption-1-regular text-text-tertiary">Template supports up to 6 printed rows.</span>
        </div>
      </div>

      <div className={SUMMARY}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="text-body-semibold text-accent-700">Calculated Summary</div>
          <Button variant="secondary" size="small" leadingIcon={RiSaveLine} onClick={onSaveDraft}>
            {saved ? 'Saved' : 'Save Draft'}
          </Button>
        </div>
        <div className="flex flex-col gap-2 text-body-regular">
          <div className="flex justify-between">
            <span className="text-text-secondary">Subtotal</span>
            <span className="font-semibold text-text-primary">₹{fmtReceipt(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-text-secondary">TDS @ {safeTdsPercent}%</span>
            <span className="font-semibold text-text-destructive">- ₹{fmtReceipt(tds)}</span>
          </div>
          <div className="mt-2 flex justify-between border-t border-separator-border pt-2">
            <span className="font-semibold text-accent-700">Grand Total</span>
            <span className="font-bold text-accent-700">₹{fmtReceipt(grandTotal)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

