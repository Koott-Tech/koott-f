'use client';

import { useMemo } from 'react';
import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Input } from '@/components/board/base/input/input';
import { FormDrawer } from '@/components/admin/kit';
import { DateField, ErrorText, FormSection, Hint, SelectField, TimeSelects } from '@/components/admin/bookings/forms/fields';
import { EXPIRY_MODES, NEW_COUPON, TYPES, couponBody, couponValues, couponsApi, istTodayYmd, previewOf, validateCoupon } from './couponsData';

function Preview({ values }) {
  const p = previewOf(values);
  if (!p) return null;
  return (
    <p className="rounded-xl border border-border-button-default bg-background-secondary-default px-3 py-2 text-body-regular text-text-primary" aria-live="polite">
      On a ₹1,000 booking this takes off <strong>₹{p.off.toLocaleString('en-IN')}</strong>; the client pays{' '}
      <strong>₹{p.net.toLocaleString('en-IN')}</strong>.
    </p>
  );
}

function CouponFields({ form }) {
  const v = form.values;
  const pctType = v.discount_type !== 'fixed';
  return (
    <>
      <FormSection title="Code">
        <Input
          label="Code"
          isRequired
          autoComplete="off"
          placeholder="WELCOME20"
          hint="Letters, numbers, - and _. Clients see it in capitals."
          {...form.field('code')}
          onChange={(x) => form.setValue('code', String(x).toUpperCase())}
        />
        <Input label="Description" autoComplete="off" placeholder="Launch offer for new clients" hint="An internal note; clients don’t see it." {...form.field('description')} />
      </FormSection>

      <FormSection title="Discount">
        <SelectField label="Discount type" value={v.discount_type} onChange={(x) => form.setValue('discount_type', x || 'percentage')} options={TYPES} />
        <Input
          label={pctType ? 'Percentage off (%)' : 'Amount off (₹)'}
          isRequired
          type="number"
          inputMode="decimal"
          min={1}
          step="0.01"
          max={pctType ? 100 : undefined}
          placeholder={pctType ? '20' : '100'}
          hint={pctType ? 'e.g. 20 for 20% off; 100 at most.' : 'e.g. 100 for ₹100 off.'}
          {...form.field('discount_value')}
        />
        {pctType ? (
          <Input
            label="Maximum discount (₹)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="500"
            hint="Caps a percentage coupon. Leave it blank for no cap."
            {...form.field('max_discount_amount')}
          />
        ) : null}
        <Input
          label="Minimum order (₹)"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          placeholder="0"
          hint="The coupon applies only at or above this amount."
          {...form.field('min_order_amount')}
        />
        <Preview values={v} />
      </FormSection>

      <FormSection title="Expiry">
        <SelectField
          label="Expires"
          value={v.expiry_mode}
          onChange={(x) => {
            form.setValue('expiry_mode', x || 'days');
            form.setError('expiry', null);
          }}
          options={EXPIRY_MODES}
        />
        {v.expiry_mode === 'days' ? (
          <Input
            label="Days from now"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="30"
            {...form.field('expires_in_days')}
            isInvalid={Boolean(form.errors.expiry)}
            errorMessage={form.errors.expiry}
            onChange={(x) => {
              form.setValue('expires_in_days', x);
              form.setError('expiry', null);
            }}
          />
        ) : null}
        {v.expiry_mode === 'date' ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <DateField
              label="Date"
              min={istTodayYmd()}
              value={v.expiry_date}
              onChange={(x) => {
                form.setValue('expiry_date', x);
                form.setError('expiry', null);
              }}
              error={form.errors.expiry}
            />
            <TimeSelects
              label="Time (IST)"
              value={v.expiry_time}
              onChange={(x) => {
                form.setValue('expiry_time', x);
                form.setError('expiry', null);
              }}
            />
          </div>
        ) : null}
        {v.expiry_mode === 'none' ? <Hint>It stays valid until you deactivate it.</Hint> : null}
      </FormSection>

      <FormSection title="Limits">
        <Input
          label="Total uses"
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Unlimited"
          hint="How many times in all. Blank is unlimited."
          {...form.field('max_redemptions')}
        />
        <Input
          label="Uses per client"
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="1"
          hint="Blank is 1 per client (the server’s default)."
          {...form.field('per_user_limit')}
        />
        <div className="flex flex-col gap-1">
          <Checkbox isSelected={Boolean(v.is_active)} onChange={(on) => form.setValue('is_active', on)}>
            Active: clients can use this code
          </Checkbox>
          <ErrorText>{form.errors.is_active}</ErrorText>
        </div>
      </FormSection>
    </>
  );
}

/**
 * Create or edit a coupon (POST / PUT /coupons/admin) in a form drawer.
 * coupon: null for a new one. The server checks the same rules again; a
 * code clash comes back as the form error.
 */
export function CouponForm({ isOpen, coupon, onClose, onSaved }) {
  const initialValues = useMemo(() => (coupon ? couponValues(coupon) : { ...NEW_COUPON }), [coupon]);
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={coupon ? 'Edit coupon' : 'New coupon'}
      description={coupon ? coupon.code : 'Every rule is checked again when a client pays.'}
      initialValues={initialValues}
      validate={(v) => validateCoupon(v)}
      onSubmit={(v) => (coupon ? couponsApi.update(coupon.id, couponBody(v)) : couponsApi.create(couponBody(v)))}
      onSaved={onSaved}
      submitLabel={coupon ? 'Save changes' : 'Create coupon'}
    >
      {(form) => <CouponFields form={form} />}
    </FormDrawer>
  );
}
