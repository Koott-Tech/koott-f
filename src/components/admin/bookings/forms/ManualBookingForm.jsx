'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { RiAddLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Input } from '@/components/board/base/input/input';
import { RadioCard } from '@/components/board/base/radio/radio-card';
import { RadioGroup } from '@/components/board/base/radio/radio';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { FormDrawer } from '@/components/admin/kit';
import { adminApi } from '@/lib/api/staff';
import { useTherapistList } from '../useTherapistOptions';
import FreeTimes, { clearFreeTimesCache, kindForPackageType } from './FreeTimes';
import { DateField, ErrorText, FormSection, Hint, Notice, SelectField, TimeSelects, UploadField } from './fields';
import { MINUTES_5, longDate, time12, todayYmd } from './formUtils';
import {
  COUNTRY_CODES,
  DURATION_OPTIONS,
  EMERGENCY_CONTACT_MAX,
  PAYMENT_METHOD_OPTIONS,
  RECEIPT_TYPES,
  RECORD_ROW_STATUS_OPTIONS,
  RECORD_STATUS_OPTIONS,
  SESSION_STAGE_OPTIONS,
  SESSION_TYPE_OPTIONS,
  existingClients,
  generatePassword,
  isCustomPackage,
  manualInitialValues,
  manualPath,
  newClientBody,
  newRequestKey,
  normalizeCountryCode,
  packageCountFor,
  packageUpfrontBody,
  recordPackageBody,
  resizeRows,
  resolveSessionType,
  singleBookingBody,
  validateManual,
} from './manualBooking';
import { ClientPicker, TherapistPicker } from './pickers';

const COUNTRY_OPTIONS = [{ value: 'custom', label: 'Custom' }, ...COUNTRY_CODES.map((c) => ({ value: c, label: c }))];
const BLANK_SCHEDULE = { date: '', time: '' };
const BLANK_RECORD = { date: '', time: '', status: 'completed' };

function ManualFields({ form, recordOnly, setUploading, onExistingClient }) {
  const v = form.values;
  const e = form.errors;
  const { options: therapists } = useTherapistList();
  const count = packageCountFor(v.session_type, v.custom_count);
  const path = manualPath(v, { recordOnly });
  const effectiveType = resolveSessionType(v.session_type, v.custom_count);
  const kind = kindForPackageType(effectiveType, undefined, v.duration);
  const viaRazorpay = v.payment_method === 'razorpay_link';
  const presetCode = COUNTRY_CODES.includes(v.new_country_code);
  const inUse = v.client_mode === 'new' ? existingClients(form.error) : [];
  const [taken, setTaken] = useState(null); // an existing client taken instead of a new one

  // A new session type (or custom size) resizes the per-session rows and,
  // for a package record, prefills its total.
  const setType = (type, customCount = v.custom_count) => {
    const n = packageCountFor(type, customCount);
    form.setValues({
      session_type: type,
      custom_count: customCount,
      schedules: resizeRows(v.schedules, n, BLANK_SCHEDULE),
      ...(n <= 0 ? { schedule_all: false } : { record_total: String(n) }),
    });
  };

  // Picking a therapist starts over at an individual session and prefills
  // the amount from their individual session price (whole rupees).
  const setTherapist = (id) => {
    const price = therapists.find((t) => t.value === id)?.price;
    form.setValues({
      psychologist_id: id,
      session_type: 'individual',
      schedules: [],
      schedule_all: false,
      ...(id && price != null && price !== '' ? { amount: String(Math.round(parseFloat(price))) } : {}),
    });
  };

  const setRow = (key, idx, patch) => form.setValue(key, v[key].map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  return (
    <>
      <FormSection title="Client">
        <SegmentedControl
          aria-label="Client"
          className="self-start"
          selectedKeys={[v.client_mode]}
          onSelectionChange={(keys) => {
            const k = [...keys][0];
            if (!k) return;
            setTaken(null);
            if (k === 'existing') onExistingClient();
            form.setValues({ client_mode: String(k), client_id: '' });
          }}
        >
          <SegmentedControlItem id="existing">Existing client</SegmentedControlItem>
          <SegmentedControlItem id="new">New client</SegmentedControlItem>
        </SegmentedControl>
        {v.client_mode === 'new' ? (
          <>
            {inUse.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-border-button-default px-3 py-2">
                <div className="flex min-w-0 flex-col">
                  <span className="text-caption-1-medium text-text-secondary">Existing client</span>
                  <span className="truncate text-body-medium text-text-primary">{c.label}</span>
                  <span className="truncate text-caption-1-regular text-text-secondary">{[c.email, c.phone].filter(Boolean).join(' · ')}</span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  className="shrink-0"
                  aria-label={`Use ${c.label}`}
                  onClick={() => {
                    setTaken(c);
                    onExistingClient();
                    form.setValues({ client_mode: 'existing', client_id: c.id });
                  }}
                >
                  Use this client
                </Button>
              </div>
            ))}
            <Input label="Email" type="email" isRequired placeholder="client@example.com" {...form.field('new_email')} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="First name" isRequired {...form.field('new_first_name')} />
              <Input label="Last name" placeholder="Optional" {...form.field('new_last_name')} />
            </div>
            <div className="grid grid-cols-[8rem_1fr] items-start gap-3">
              <div className="flex flex-col gap-2">
                <SelectField
                  label="Country code"
                  isRequired
                  options={COUNTRY_OPTIONS}
                  value={presetCode ? v.new_country_code : 'custom'}
                  onChange={(c) => form.setValue('new_country_code', c === 'custom' ? '' : c)}
                  error={presetCode ? e.new_country_code : undefined}
                />
                {!presetCode ? (
                  <Input
                    aria-label="Custom country code"
                    placeholder="+Code"
                    inputMode="numeric"
                    value={v.new_country_code}
                    onChange={(x) => form.setValue('new_country_code', normalizeCountryCode(x))}
                    isInvalid={Boolean(e.new_country_code)}
                    errorMessage={e.new_country_code}
                  />
                ) : null}
              </div>
              <Input
                label="Phone"
                type="tel"
                isRequired
                placeholder="9876543210"
                value={v.new_phone}
                onChange={(x) => form.setValue('new_phone', x.replace(/\D/g, ''))}
                isInvalid={Boolean(e.new_phone)}
                errorMessage={e.new_phone}
              />
            </div>
            <Hint>
              {recordOnly
                ? 'A client account is created. No message is sent to them. They use “Forgot password” to sign in.'
                : 'A client account is created with a generated login password.'}
            </Hint>
          </>
        ) : (
          <ClientPicker
            isRequired
            initial={taken}
            value={v.client_id}
            onChange={(id) => form.setValue('client_id', id)}
            error={e.client_id}
          />
        )}
        {!recordOnly ? (
          <Input
            label="Emergency contact number"
            inputMode="tel"
            placeholder="Optional"
            maxLength={EMERGENCY_CONTACT_MAX}
            hint="Shown in the therapist’s calendar event. The client is invited to it and sees it too."
            {...form.field('emergency_contact')}
          />
        ) : null}
      </FormSection>

      <FormSection title="Therapist and session">
        <TherapistPicker isRequired value={v.psychologist_id} onChange={setTherapist} error={e.psychologist_id} />
        {v.psychologist_id ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Session type" options={SESSION_TYPE_OPTIONS} value={v.session_type} onChange={(t) => setType(t)} />
              <SelectField
                label="Stage"
                options={SESSION_STAGE_OPTIONS}
                value={v.session_stage}
                onChange={(s) => form.setValue('session_stage', s)}
              />
            </div>
            {isCustomPackage(v.session_type) ? (
              <Input
                label="Sessions in the package"
                isRequired
                type="number"
                min={1}
                max={50}
                value={v.custom_count}
                onChange={(n) => setType(v.session_type, n)}
                isInvalid={Boolean(e.custom_count)}
                errorMessage={e.custom_count}
                hint={count > 0 ? `${v.session_type === 'couple_package_custom' ? 'Couple package' : 'Package'} of ${count}` : 'Enter 1 or more.'}
              />
            ) : null}
            <SelectField
              label="Length"
              options={DURATION_OPTIONS}
              value={v.duration}
              onChange={(d) => form.setValue('duration', d)}
              hint="Sets the Google Calendar event’s length: 15 minutes for psychiatry, say."
            />
          </>
        ) : null}
      </FormSection>

      {v.psychologist_id ? (
        <FormSection title="When">
          {!recordOnly && count > 0 ? (
            <RadioGroup
              aria-label={`How to schedule this package of ${count}`}
              value={v.schedule_all ? 'all' : 'first'}
              onChange={(x) =>
                form.setValues({ schedule_all: x === 'all', schedules: resizeRows(v.schedules, count, BLANK_SCHEDULE) })
              }
            >
              <RadioCard value="first" title="Book the first session now" description="Schedule the rest later, one at a time." />
              <RadioCard value="all" title={`Schedule all ${count} now`} description={`Pick ${count} dates and times.`} />
            </RadioGroup>
          ) : null}

          {path === 'packageUpfront' ? (
            <div className="flex flex-col gap-4">
              <Hint>Each session is booked now with its own Meet link, email and WhatsApp.</Hint>
              {v.schedules.map((row, idx) => (
                <div key={idx} className="flex flex-col gap-3 rounded-xl border border-border-button-default p-3">
                  <DateField
                    label={`Session ${idx + 1} date`}
                    min={todayYmd()}
                    value={row.date}
                    onChange={(d) => setRow('schedules', idx, { date: d, time: '' })}
                  />
                  {row.date ? (
                    <FreeTimes
                      label={`Session ${idx + 1} time`}
                      psychologistId={v.psychologist_id}
                      date={row.date}
                      kind={kind}
                      value={row.time}
                      onChange={(t) => setRow('schedules', idx, { time: t })}
                    >
                      <TimeSelects label="Custom time" value={row.time} onChange={(t) => setRow('schedules', idx, { time: t })} />
                    </FreeTimes>
                  ) : null}
                </div>
              ))}
              <ErrorText>{e.schedules}</ErrorText>
            </div>
          ) : path === 'recordPackage' ? (
            <div className="flex flex-col gap-4">
              <Input
                label="Sessions in the package"
                type="number"
                min={1}
                {...form.field('record_total')}
                hint={`Recording ${v.records.length} now · ${Math.max((parseInt(v.record_total, 10) || 0) - v.records.length, 0)} left to book later`}
              />
              {v.records.map((row, idx) => (
                <div key={idx} className="flex flex-col gap-3 rounded-xl border border-border-button-default p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-body-medium text-text-primary">Session {idx + 1}</span>
                    {v.records.length > 1 ? (
                      <IconButton
                        type="button"
                        size="small"
                        icon={RiDeleteBinLine}
                        aria-label={`Remove session ${idx + 1}`}
                        onClick={() => form.setValue('records', v.records.filter((_, i) => i !== idx))}
                      />
                    ) : null}
                  </div>
                  <DateField label={`Session ${idx + 1} date`} value={row.date} onChange={(d) => setRow('records', idx, { date: d })} />
                  <TimeSelects label="Time" minutes={MINUTES_5} value={row.time} onChange={(t) => setRow('records', idx, { time: t })} />
                  <SelectField
                    label="Status"
                    options={RECORD_ROW_STATUS_OPTIONS}
                    value={row.status}
                    onChange={(s) => setRow('records', idx, { status: s })}
                  />
                </div>
              ))}
              <Button
                type="button"
                variant="secondary"
                size="small"
                leadingIcon={RiAddLine}
                className="self-start"
                disabled={v.records.length >= (parseInt(v.record_total, 10) || 0)}
                onClick={() => form.setValue('records', [...v.records, { ...BLANK_RECORD }])}
              >
                Add another session
              </Button>
              <ErrorText>{e.records}</ErrorText>
              <Notice>
                Records only: no calendar events, emails or WhatsApp. The whole package amount (below) is recorded on
                the first session; the rest are ₹0.
              </Notice>
            </div>
          ) : (
            <>
              <DateField
                label={count > 0 ? 'First session date' : 'Session date'}
                isRequired
                // Add record logs sessions that already happened: past days allowed.
                min={recordOnly ? undefined : todayYmd()}
                value={v.date}
                onChange={(d) => form.setValues({ date: d, time: '' })}
                error={e.date}
              />
              {v.date ? (
                <FreeTimes
                  psychologistId={v.psychologist_id}
                  date={v.date}
                  kind={kind}
                  value={v.time}
                  onChange={(t) => form.setValue('time', t)}
                  error={e.time}
                >
                  <TimeSelects label="Custom time" value={v.time} onChange={(t) => form.setValue('time', t)} />
                </FreeTimes>
              ) : (
                <Hint>Pick a date to see the therapist’s free times.</Hint>
              )}
              {v.date && v.time ? (
                <p className="text-caption-1-regular text-text-secondary">
                  {longDate(v.date)} at {time12(v.time)}
                </p>
              ) : null}
            </>
          )}
        </FormSection>
      ) : null}

      <FormSection title="Payment">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Amount (₹)" isRequired type="number" min={0} step={1} placeholder="Amount" {...form.field('amount')} />
          <Input label="Therapist commission (₹)" type="number" min={0} step={1} placeholder="0" {...form.field('commission')} />
        </div>
        <DateField
          label="Payment received on"
          isRequired
          max={todayYmd()}
          value={v.payment_date}
          onChange={(d) => form.setValue('payment_date', d)}
          error={e.payment_date}
        />
        <SelectField
          label="Payment method"
          isRequired
          options={PAYMENT_METHOD_OPTIONS}
          value={v.payment_method}
          onChange={(m) => form.setValue('payment_method', m)}
          hint={
            viaRazorpay
              ? 'Razorpay keeps its fee and pays the rest to our account in a few days.'
              : 'Lands straight in the company account. No gateway fee.'
          }
        />
        {viaRazorpay ? (
          <Input
            label="Razorpay fee (₹)"
            type="number"
            min={0}
            step={0.01}
            placeholder="From the Razorpay dashboard, incl. GST"
            hint="Optional: finance uses an estimate until it’s filled in."
            {...form.field('gateway_fee')}
          />
        ) : null}
        <UploadField
          label="Payment screenshot"
          isRequired={!recordOnly}
          bucket="manual-bookings"
          accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
          types={RECEIPT_TYPES}
          typesMessage="Upload a JPG, PNG, WebP or GIF image."
          buttonLabel="Upload screenshot"
          value={v.receipt}
          onChange={(f) => form.setValue('receipt', f)}
          onUploadingChange={setUploading}
          error={e.receipt}
          hint="A screenshot of the payment confirmation."
        />
      </FormSection>

      {recordOnly ? (
        <FormSection title="Record">
          {path !== 'recordPackage' ? (
            <SelectField
              label="Status"
              isRequired
              options={RECORD_STATUS_OPTIONS}
              value={v.status}
              onChange={(s) =>
                // A cancellation or refund request records ₹0, as before.
                form.setValues(s === 'cancelled' || s === 'refund_request' ? { status: s, amount: '0' } : { status: s })
              }
            />
          ) : null}
          <Input
            label="Meet link"
            type="url"
            placeholder="https://meet.google.com/xxx-xxxx-xxx"
            hint="Optional: if the meeting was made from another account."
            {...form.field('meet_link')}
          />
        </FormSection>
      ) : null}

      <Textarea label="Notes" rows={3} placeholder="Anything else about this booking" {...form.field('notes')} />
    </>
  );
}

/**
 * New booking and Add record (was AdminManualBookingModal; recordOnly is
 * Add record: a session record only, no Meet link or notifications, past
 * dates allowed). Four paths, as before:
 * - a record of package sessions that already happened (record-only package),
 * - every session of a package at once (manual-package),
 * - one session (manual, or record-only),
 * each optionally after creating a new client. A client whose email or phone is in
 * use already is not made again: the form offers the existing one.
 */
export default function ManualBookingForm({ isOpen, recordOnly = false, onClose, actions }) {
  const [uploading, setUploading] = useState(false);
  const initialValues = useMemo(() => manualInitialValues(), []);
  // Clients made by an earlier try whose booking then failed: reused, not made again. New booking
  // knows them by email. Add record by all it sent for them, so other details are another client,
  // and it forgets them when an existing client is chosen and when the form closes.
  const createdClients = useRef(new Map()); // email, or the whole body → client id
  const forgetClients = () => {
    if (recordOnly) createdClients.current.clear();
  };
  useEffect(() => {
    if (recordOnly && !isOpen) createdClients.current.clear();
  }, [recordOnly, isOpen]);
  /* One request_key per opened form (stories 12.1 and 5.3): every submit and retry of
     this form sends the same one, to whichever of the four calls, so koott-b saves it
     once; a new one when the form opens again and after a success. */
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const [wasOpen, setWasOpen] = useState(Boolean(isOpen));
  if (wasOpen !== Boolean(isOpen)) {
    setWasOpen(Boolean(isOpen));
    if (isOpen) setRequestKey(newRequestKey());
  }

  const send = async (call, body) => {
    try {
      return await call({ ...body, request_key: requestKey });
    } catch (error) {
      // A key koott-b can't read: a fresh one for the next try. REQUEST_ALREADY_USED and
      // REQUEST_IN_PROGRESS keep it (their message says what to do).
      if (error?.code === 'REQUEST_KEY_INVALID') setRequestKey(newRequestKey());
      throw error;
    }
  };

  const submit = async (v) => {
    const path = manualPath(v, { recordOnly });
    let clientId = v.client_id;
    if (v.client_mode === 'new') {
      const body = newClientBody(v, generatePassword(), { recordOnly });
      const who = recordOnly ? JSON.stringify(body) : body.email;
      clientId = createdClients.current.get(who);
      if (!clientId) {
        const res = await adminApi.createUser(body);
        if (!res?.success) throw new Error(res?.message || 'Couldn’t create the client.');
        // The client profile's id, not the user's (the server can look up either).
        clientId = res.data?.user?.profile?.id || res.data?.user?.id;
        if (!clientId) throw new Error('The client was created but its id didn’t come back. Find them under Existing client.');
        createdClients.current.set(who, clientId);
      }
    }

    const res = await {
      recordPackage: () => send(adminApi.createRecordOnlyPackage, recordPackageBody(v, clientId)),
      packageUpfront: () => send(adminApi.createManualPackageBooking, packageUpfrontBody(v, clientId)),
      single: () => send(recordOnly ? adminApi.createRecordOnlyBooking : adminApi.createManualBooking, singleBookingBody(v, clientId, { recordOnly })),
    }[path]();
    if (!res?.success) throw new Error(res?.message || res?.error || 'Couldn’t create the booking.');
    // A repeat of this form's key answers 201 with the first booking and
    // duplicate_submission: true: nothing new was made, and it is booked.
    return res.data;
  };

  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={recordOnly ? 'Add session record' : 'New booking'}
      description={
        recordOnly
          ? 'A record only: no Meet link and no notifications. For a meeting made elsewhere.'
          : 'For a payment or booking that couldn’t go through the site.'
      }
      size="lg"
      initialValues={initialValues}
      validate={(v) => validateManual(v, { recordOnly })}
      onSubmit={submit}
      onSaved={() => {
        setRequestKey(newRequestKey());
        createdClients.current.clear();
        clearFreeTimesCache();
        actions.created(recordOnly ? 'addRecord' : 'newBooking');
      }}
      submitLabel={recordOnly ? 'Add record' : 'Create booking'}
      pendingLabel={recordOnly ? 'Adding…' : 'Creating…'}
      isSubmitDisabled={uploading}
      submitDisabledLabel="Uploading…"
    >
      {(form) => <ManualFields form={form} recordOnly={recordOnly} setUploading={setUploading} onExistingClient={forgetClients} />}
    </FormDrawer>
  );
}
