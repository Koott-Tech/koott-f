'use client';

import { useMemo, useRef, useState } from 'react';
import { RiPriceTag3Line } from '@remixicon/react';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { FieldErrorText, FormDrawer } from '@/components/admin/kit';
import { ErrorText, FormSection, Hint, SelectField } from '@/components/admin/bookings/forms/fields';
import {
  KINDS, NEW_PLAN, STATUSES, changedBody, planBody, planValues, plansApi, priceChange, priceChangeText, serverFieldError, validatePlan,
} from './plansData';

/** The therapist types a plan names (GET /admin/tags `type` rows); none picked = any therapist. */
function TherapistTypes({ form, types, error }) {
  const picked = form.values.therapist_types || [];
  const known = new Set(types.map((t) => t.value));
  // A value the vocabulary no longer lists stays visible, so a save never drops it silently.
  const rows = [...types, ...picked.filter((v) => !known.has(v)).map((v) => ({ value: v, label: v }))];
  const toggle = (value, on) => form.setValue('therapist_types', on ? [...picked, value] : picked.filter((v) => v !== value));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-body-medium text-text-primary">Therapist types</legend>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map((t) => (
          <Checkbox key={t.value} isSelected={picked.includes(t.value)} onChange={(on) => toggle(t.value, on)}>
            {t.label}
          </Checkbox>
        ))}
      </div>
      <Hint>None picked: any therapist.</Hint>
      <FieldErrorText name="therapist_types" />
    </fieldset>
  );
}

function PlanFields({ form, types, typesError }) {
  const v = form.values;
  const number = (name, label, { hint, step = '1', inputMode = 'numeric', placeholder } = {}) => (
    <Input label={label} type="number" inputMode={inputMode} min={step === '1' ? 1 : 0} step={step} placeholder={placeholder} hint={hint} {...form.field(name)} />
  );
  return (
    <>
      <FormSection title="Plan">
        <Input label="Name" isRequired autoComplete="off" {...form.field('name')} />
        <Input label="Slug" isRequired autoComplete="off" hint="Lower-case letters, digits and single hyphens." {...form.field('slug')} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Kind" value={v.kind} onChange={(x) => form.setValue('kind', x || 'package')} options={KINDS} error={form.errors.kind} />
          <SelectField label="Status" value={v.status} onChange={(x) => form.setValue('status', x || 'draft')} options={STATUSES} error={form.errors.status} />
        </div>
      </FormSection>

      <FormSection title="Price">
        {number('price', 'Price (₹)', { step: '0.01', inputMode: 'decimal', hint: 'Leave it blank for “Contact us”.' })}
        <Input label="Unit" autoComplete="off" placeholder="per session" {...form.field('unit')} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {number('session_count', 'Sessions')}
          {number('validity_days', 'Validity (days)')}
        </div>
      </FormSection>

      <FormSection title="On the Pricing page">
        <Input label="Note" autoComplete="off" {...form.field('note')} />
        <div className="flex flex-col gap-1">
          <Textarea label="Features (one per line)" rows={4} value={v.features} onChange={(x) => form.setValue('features', x)} isInvalid={Boolean(form.errors.features)} />
          <FieldErrorText name="features" />
        </div>
        <div className="flex flex-col gap-1">
          <Checkbox isSelected={Boolean(v.highlight)} onChange={(on) => form.setValue('highlight', on)}>
            Highlight this plan
          </Checkbox>
          <FieldErrorText name="highlight" />
        </div>
        {number('sort_order', 'Order', { hint: 'Lower comes first. Blank puts a new plan last.' })}
      </FormSection>

      <FormSection title="Who it covers">
        <TherapistTypes form={form} types={types} error={typesError} />
      </FormSection>
    </>
  );
}

/** "Keep price": the save stops with nothing sent (FormDrawer shows no error for it). */
class KeptPrice {}

/**
 * Add or edit a plan (POST / PUT /admin/plans) in a form drawer. plan: null
 * for a new one. A save that changes the price asks first (copy-review line);
 * No keeps the drawer open with nothing sent. koott-b's 400 shows under the
 * field it names.
 */
export function PlanForm({ isOpen, plan, types, typesError, onClose, onSaved }) {
  const initialValues = useMemo(() => (plan ? planValues(plan) : { ...NEW_PLAN }), [plan]);
  const [confirm, setConfirm] = useState(null); // { text }
  const answer = useRef(null);

  const askPrice = (change) => new Promise((resolve) => {
    answer.current = resolve;
    setConfirm({ text: priceChangeText(change) });
  });
  const settle = (yes) => {
    answer.current?.(yes);
    answer.current = null;
    setConfirm(null);
  };

  const submit = async (v) => {
    const change = priceChange(plan, v);
    // Not an Error and no message: the drawer stays open and shows nothing new.
    if (change && !(await askPrice(change))) throw new KeptPrice();
    try {
      if (!plan) return await plansApi.create(planBody(v));
      const body = changedBody(plan, v);
      if (!Object.keys(body).length) return { plan, changed: false };
      return await plansApi.update(plan.id, body);
    } catch (err) {
      throw serverFieldError(err);
    }
  };

  return (
    <>
      <FormDrawer
        isOpen={isOpen}
        onClose={onClose}
        title={plan ? 'Edit plan' : 'New plan'}
        description={plan ? plan.name : 'A new plan starts as a draft: it is not on the Pricing page until it is on sale.'}
        initialValues={initialValues}
        validate={validatePlan}
        onSubmit={submit}
        onSaved={onSaved}
        submitLabel={plan ? 'Save changes' : 'Create plan'}
      >
        {(form) => <PlanFields form={form} types={types} typesError={typesError} />}
      </FormDrawer>
      <AlertDialog
        isOpen={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
        variant="default"
        icon={RiPriceTag3Line}
        title="Change the price?"
        description={confirm?.text}
        confirmLabel="Change price"
        cancelLabel="Keep price"
        onCancel={() => settle(false)}
        onConfirm={() => settle(true)}
      />
    </>
  );
}

export default PlanForm;
