'use client';

import { useState } from 'react';
import { RiAddLine, RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Input } from '@/components/board/base/input/input';
import { Radio, RadioGroup } from '@/components/board/base/radio/radio';
import { ErrorText, FormSection, Hint, Notice } from '@/components/admin/bookings/forms/fields';
import { emptyPlan, hasValidity, isRemoved, newPlanKey, priceKey, sessionsKey } from './planFields';
import { VALIDITY_HINT, validityKey } from './profileForm';

const NOT_LOADED = 'Close and open the form to try again.';

/** A label that also names its plan, for a screen reader. */
const of = (label, plan) => (
  <>
    {label}
    <span className="sr-only">, {plan}</span>
  </>
);

function PlanBox({ children }) {
  return <li className="flex flex-col gap-3 rounded-xl border border-border-button-default px-3 py-3">{children}</li>;
}

/** A couple's plan can have the same name as one for a single person. */
const titleOf = (plan) => `${plan.name}${plan.couple && !/couple/i.test(plan.name) ? ' · Couple' : ''}`;

/** Asked before a stored plan goes. The words hold in both cases: deleted, or switched off because it was bought. */
function Question({ plan, suggests, disabled, onKeep, onRemove }) {
  return (
    <div role="group" aria-label={`Remove plan, ${titleOf(plan)}`} className="flex flex-col gap-3">
      <p role="alert" className="text-body-regular text-text-primary">
        {suggests ? 'Suggest removing this plan? If Admin approves, clients can no longer buy it.' : 'Remove this plan? Clients can no longer buy it.'} What they bought stays.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="xs" variant="secondary" disabled={disabled} onClick={onRemove}>Remove</Button>
        <Button type="button" size="xs" variant="ghost" autoFocus onClick={onKeep}>Keep</Button>
      </div>
    </div>
  );
}

function Removed({ plan, suggests, disabled, onUndo }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status" className="min-w-0 flex-1 text-body-regular text-text-secondary">{suggests ? 'Admin will be asked when you save.' : 'Will be removed when you save.'}</p>
      <Button type="button" size="xs" variant="ghost" autoFocus aria-label={`Undo, ${titleOf(plan)}`} disabled={disabled} onClick={onUndo}>Undo</Button>
    </div>
  );
}

/**
 * The price of a therapy session and the therapist's plans, in Edit profile (story 5.3): each plan's
 * price, sessions and validity, and new plans. `suggests`: for HR, whose prices Admin approves.
 * `again`: a save was refused, and the fields show what is stored since.
 * A stored plan is deleted with the save, after a question. koott-b deletes it, or switches it off when
 * a client has bought it, and says which. In Add therapist nothing is stored yet.
 */
export default function PriceFields({ form, suggests, again }) {
  const v = form.values;
  const [asking, setAsking] = useState(null); // the id of the plan whose question is open
  const [back, setBack] = useState(null); // its bin comes back after Keep or Undo, with the keyboard's place
  const said = { suggests, disabled: form.isSubmitting };
  const { own, rows } = v.prices || { own: null, rows: null };
  const validityOf = new Set((v.packageRows || []).map((pkg) => pkg.id));
  const setPlan = (key, patch) => form.setValue('newPlans', v.newPlans.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const field = (plan, name) => ({
    name: newPlanKey(plan, name),
    value: plan[name],
    onChange: (value) => {
      setPlan(plan.key, { [name]: value });
      form.setError(newPlanKey(plan, name), null);
    },
    isInvalid: Boolean(form.errors[newPlanKey(plan, name)]),
    errorMessage: form.errors[newPlanKey(plan, name)],
  });
  const number = { inputMode: 'numeric', autoComplete: 'off' };
  return (
    <FormSection title="Price and plans">
      {suggests ? <Notice>Admin has to approve {rows?.length ? 'a price, a new plan or a removal' : 'a price or a new plan'} first. Until then nothing changes for clients.</Notice> : null}
      {again ? <Notice>The prices were loaded again. Please check them.{again.suggested ? ' What you sent before may already wait for Admin: see Price suggestions.' : ''}</Notice> : null}
      {own === null ? <Notice>Couldn’t load the price. {NOT_LOADED}</Notice> : <Input label="Price for a session (₹)" {...number} {...form.field('price')} />}
      {rows === null ? (
        <Notice>Couldn’t load the packages. {NOT_LOADED}</Notice>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {rows.map((plan) => (
              <PlanBox key={plan.id}>
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 text-body-2-regular text-text-primary">
                    {titleOf(plan)}
                  </p>
                  {isRemoved(v, plan.id) || asking === plan.id ? null : (
                    <IconButton icon={RiDeleteBinLine} size="small" type="button" aria-label={`Remove plan, ${titleOf(plan)}`} autoFocus={back === plan.id} disabled={form.isSubmitting} onClick={() => setAsking(plan.id)} />
                  )}
                </div>
                {isRemoved(v, plan.id) ? (
                  <Removed
                    plan={plan}
                    {...said}
                    onUndo={() => {
                      setBack(plan.id);
                      form.setValue('removed', v.removed.filter((id) => id !== plan.id));
                    }}
                  />
                ) : asking === plan.id ? (
                  <Question
                    plan={plan}
                    {...said}
                    onKeep={() => {
                      setBack(plan.id);
                      setAsking(null);
                    }}
                    onRemove={() => {
                      setAsking(null);
                      form.setValue('removed', [...v.removed, plan.id]);
                    }}
                  />
                ) : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Input label={of('Price (₹)', plan.name)} {...number} {...form.field(priceKey(plan))} />
                  <Input label={of('Sessions', plan.name)} {...number} {...form.field(sessionsKey(plan))} />
                  {validityOf.has(plan.id) ? <Input label={of('Validity (days)', plan.name)} {...number} {...form.field(validityKey(plan))} /> : null}
                </div>}
              </PlanBox>
            ))}
            {/* Psychiatry plans and ones in another currency: only their validity, as before. */}
            {(v.packageRows || []).filter((pkg) => !rows.some((plan) => plan.id === pkg.id)).map((pkg) => (
              <PlanBox key={pkg.id}>
                <p className="text-body-2-regular text-text-primary">{pkg.name}</p>
                <Input label={of('Validity (days)', pkg.name)} {...number} {...form.field(validityKey(pkg))} />
              </PlanBox>
            ))}
            {v.newPlans.map((plan) => (
              <PlanBox key={plan.key}>
                <div className="flex items-start gap-2">
                  <Input label="Name" className="min-w-0 flex-1" autoComplete="off" {...field(plan, 'name')} />
                  <IconButton
                    icon={RiDeleteBinLine}
                    size="small"
                    type="button"
                    aria-label="Remove plan"
                    className="mt-7"
                    onClick={() => form.setValue('newPlans', v.newPlans.filter((p) => p.key !== plan.key))}
                  />
                </div>
                <div>
                  <RadioGroup aria-label="For" orientation="horizontal" className="flex-row flex-wrap gap-4" {...kindField(field(plan, 'kind'))}>
                    <Radio value="individual">Individual</Radio>
                    <Radio value="couple">Couple</Radio>
                  </RadioGroup>
                  <ErrorText>{form.errors[newPlanKey(plan, 'kind')]}</ErrorText>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Input label="Price (₹)" {...number} {...field(plan, 'price')} />
                  <Input label="Sessions" {...number} {...field(plan, 'sessions')} />
                  {hasValidity(plan) ? <Input label="Validity (days)" {...number} {...field(plan, 'validity')} /> : null}
                </div>
              </PlanBox>
            ))}
          </ul>
          <Hint>Validity: {VALIDITY_HINT.charAt(0).toLowerCase() + VALIDITY_HINT.slice(1)}</Hint>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            leadingIcon={RiAddLine}
            className="self-start"
            onClick={() => form.setValue('newPlans', [...v.newPlans, emptyPlan(v.newPlans)])}
          >
            Add plan
          </Button>
        </>
      )}
    </FormSection>
  );
}

const kindField = ({ value, onChange, name, isInvalid }) => ({ value, onChange, name, isInvalid });
