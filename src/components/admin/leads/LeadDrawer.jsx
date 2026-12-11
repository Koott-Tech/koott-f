'use client';

import { useEffect, useRef, useState } from 'react';
import {
  RiCheckboxCircleLine,
  RiEditLine,
  RiMailLine,
  RiPhoneLine,
  RiTaskLine,
  RiUserFollowLine,
  RiWhatsappLine,
} from '@remixicon/react';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import { DetailDrawer, HistorySection } from '@/components/admin/kit';
import { ClientLink } from '@/components/admin/clients/ClientLink';
import { ErrorText, SelectField } from '@/components/admin/bookings/forms/fields';
import { CameFromBox } from '@/components/ops/CameFrom';
import { leadsApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { PeoplePicker } from './LeadForms';
import {
  CONTACT_LABEL,
  LOST_REASONS,
  STAGES,
  formatWhen,
  leadChips,
  leadName,
  ownerKeyOf,
  sourceText,
  waLink,
} from './leadFormat';

function Field({ label, children }) {
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className="min-w-0 break-words text-text-primary">{children || <span className="text-text-tertiary">—</span>}</dd>
    </>
  );
}

/** Stage buttons (New, Contacted, Follow-up, Lost) and the lost reason. */
function StageSection({ lead, actions, onConvert }) {
  const [reason, setReason] = useState(lead.lost_reason || '');
  const [error, setError] = useState('');
  const [seen, setSeen] = useState(lead.id);
  if (seen !== lead.id) {
    setSeen(lead.id);
    setReason(lead.lost_reason || '');
    setError('');
  }
  const isConverted = lead.stage === 'converted';

  const move = async (stage) => {
    setError('');
    const res = await actions.changeStage(lead, stage, reason);
    if (res?.reason === 'lost_reason') setError('Pick why the lead was lost first.');
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Stage" className="flex flex-wrap gap-2">
        {STAGES.filter((s) => s.value !== 'converted').map((s) => {
          const current = lead.stage === s.value;
          return (
            <Button
              key={s.value}
              size="small"
              variant={current ? 'primary' : 'secondary'}
              aria-pressed={current}
              disabled={isConverted}
              onClick={() => {
                if (!current) move(s.value);
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className={cx('size-2 shrink-0 rounded-full', s.dot)} />
                {s.label}
              </span>
            </Button>
          );
        })}
        {isConverted ? null : (
          <Button size="small" variant="secondary" leadingIcon={RiUserFollowLine} onClick={onConvert}>
            Converted…
          </Button>
        )}
      </div>
      {isConverted ? (
        <p className="text-body-regular text-text-secondary">
          Converted{lead.converted_at ? ` ${formatWhen(lead.converted_at)}` : ''}. A converted lead is a client; its stage stays.
        </p>
      ) : (
        <SelectField
          label="If lost, why?"
          hint="Helps Marketing see what isn’t working."
          placeholder="Pick a reason"
          value={reason}
          onChange={(r) => {
            setReason(r);
            setError('');
          }}
          options={LOST_REASONS.map((r) => ({ value: r, label: r }))}
        />
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function ContactSection({ lead, actions }) {
  const contacts = Array.isArray(lead.meta?.contacts) ? lead.meta.contacts.slice(-5).reverse() : [];
  const log = (channel) => actions.logContact(lead, channel);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {lead.phone ? (
          <ButtonLink size="small" leadingIcon={RiPhoneLine} href={`tel:${lead.phone}`} onClick={() => log('call')}>
            Call
          </ButtonLink>
        ) : null}
        {lead.phone ? (
          <ButtonLink
            size="small"
            variant="secondary"
            leadingIcon={RiWhatsappLine}
            href={waLink(lead.phone)}
            target="_blank"
            rel="noreferrer"
            onClick={() => log('whatsapp')}
          >
            WhatsApp
          </ButtonLink>
        ) : null}
        {lead.email ? (
          <ButtonLink size="small" variant="secondary" leadingIcon={RiMailLine} href={`mailto:${lead.email}`} onClick={() => log('email')}>
            Email
          </ButtonLink>
        ) : null}
        {!lead.phone && !lead.email ? <p className="text-text-secondary">No phone or email yet. Edit the lead to add one.</p> : null}
      </div>
      <p className="text-caption-1-regular text-text-secondary">
        Each is logged on the lead; a New lead becomes Contacted.
      </p>
      {contacts.length ? (
        <ul aria-label="Contact log" className="flex flex-col gap-1">
          {contacts.map((c, i) => (
            <li key={`${c.at}-${i}`} className="text-body-regular text-text-secondary">
              {CONTACT_LABEL[c.channel] || c.channel} · {formatWhen(c.at)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * LeadDrawer: one lead in the right-hand drawer (admin redesign S3.4; was
 * the old pipeline's LeadPanel). Header: Convert to client, Edit, ⋮ Add
 * task. Body: Contact (Call / WhatsApp / Email, logged), Stage (with Undo)
 * and lost reason, Owner, Details (follow-up, notes, their message, the
 * client once converted), Came from, History.
 *
 * Props:
 * - leadId, isOpen, onClose: from useDrawerParam('lead').
 * - lead: the lead (from the board, the table or a lookup), or null.
 * - isLoading, error, onRetry: while the lead is looked up by id.
 * - actions: useLeadActions' result. meKey: the signed-in person's key.
 * - onEdit(lead), onTask(lead): open the form drawers over this one.
 * Opening a lead is logged (POST /leads/:id/viewed), once per open.
 */
export default function LeadDrawer({ leadId, isOpen, onClose, lead, isLoading, error, onRetry, actions, meKey, onEdit, onTask }) {
  const [confirming, setConfirming] = useState(false);
  const [ownerSaving, setOwnerSaving] = useState(false);

  // Record of access: once per open of a lead.
  const viewed = useRef(null);
  const shownId = isOpen && lead?.id ? String(lead.id) : null;
  useEffect(() => {
    if (!shownId) {
      if (!isOpen) viewed.current = null;
      return;
    }
    if (viewed.current === shownId) return;
    viewed.current = shownId;
    leadsApi.viewed(shownId).catch(() => {});
  }, [shownId, isOpen]);

  const isOpenStage = lead && !['converted', 'lost'].includes(lead.stage);

  const convert = async () => {
    try {
      const { created } = await actions.convert(lead);
      toast.success(created ? 'Converted. A new client login was created.' : 'Converted. Linked to the existing client.');
    } catch (e) {
      toast.error('Couldn’t convert the lead.', { description: e?.message });
      throw e;
    }
  };

  const setOwner = async (key) => {
    setOwnerSaving(true);
    try {
      await actions.save(lead, { owner: key });
      toast.success('Owner changed.');
    } catch (e) {
      toast.error('Couldn’t change the owner.', { description: e?.message });
    } finally {
      setOwnerSaving(false);
    }
  };

  const sections = lead
    ? [
        { id: 'contact', title: 'Contact', content: <ContactSection lead={lead} actions={actions} /> },
        {
          id: 'stage',
          title: 'Stage',
          content: <StageSection lead={lead} actions={actions} onConvert={() => setConfirming(true)} />,
        },
        {
          id: 'owner',
          title: 'Owner',
          content: (
            <PeoplePicker
              aria-label="Owner"
              value={ownerKeyOf(lead)}
              onChange={setOwner}
              meKey={meKey}
              isDisabled={ownerSaving}
              placeholder="Nobody yet"
            />
          ),
        },
        {
          id: 'details',
          title: 'Details',
          content: (
            <div className="flex flex-col gap-3">
              <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2">
                <Field label="Phone">{lead.phone}</Field>
                <Field label="Email">{lead.email}</Field>
                <Field label="Next follow-up">{formatWhen(lead.next_follow_up_at)}</Field>
                <Field label="Source">{sourceText(lead)}</Field>
                <Field label="Arrived">{formatWhen(lead.created_at)}</Field>
                {lead.contacted_at ? <Field label="First contact">{formatWhen(lead.contacted_at)}</Field> : null}
                {lead.therapistName ? <Field label="Was booking with">{lead.therapistName}</Field> : null}
                {lead.stage === 'lost' ? <Field label="Lost because">{lead.lost_reason}</Field> : null}
                {lead.client_id ? (
                  <Field label="Client">
                    <ClientLink clientId={lead.client_id}>{lead.name || 'Open the client'}</ClientLink>
                  </Field>
                ) : null}
              </dl>
              {lead.meta?.message ? (
                <div className="flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-secondary-default p-3">
                  <p className="text-caption-1-medium text-text-secondary uppercase">Their message</p>
                  <p className="whitespace-pre-wrap text-body-regular text-text-primary">{lead.meta.message}</p>
                </div>
              ) : null}
              <div className="flex flex-col gap-1 rounded-xl border border-border-button-default bg-background-secondary-default p-3">
                <p className="text-caption-1-medium text-text-secondary uppercase">Notes</p>
                <p className="whitespace-pre-wrap text-body-regular text-text-primary">
                  {lead.notes || <span className="text-text-tertiary">No notes yet. Edit to add some.</span>}
                </p>
              </div>
            </div>
          ),
        },
        { id: 'source', title: 'Came from', content: <CameFromBox a={lead.attribution} /> },
        { id: 'history', title: 'History', content: <HistorySection recordId={lead.id} /> },
      ]
    : [];

  return (
    <>
      <DetailDrawer
        isOpen={isOpen}
        onClose={onClose}
        title={lead ? leadName(lead) : undefined}
        aria-label={lead ? undefined : 'Lead'}
        subtitle={lead ? `${sourceText(lead)} · arrived ${formatWhen(lead.created_at)}` : undefined}
        chips={lead ? [...leadChips(lead), lead.ownerName ? { id: 'owner', label: lead.ownerName, color: 'soft' } : null] : null}
        primaryAction={
          isOpenStage
            ? { id: 'convert', label: 'Convert to client', icon: RiCheckboxCircleLine, onPress: () => setConfirming(true) }
            : null
        }
        secondaryActions={lead ? [{ id: 'edit', label: 'Edit', icon: RiEditLine, onPress: () => onEdit?.(lead) }] : []}
        menuActions={lead ? [{ id: 'task', label: 'Add a task', icon: RiTaskLine, onPress: () => onTask?.(lead) }] : []}
        sections={sections}
        isLoading={!lead && isLoading}
        error={!lead && !isLoading ? error || (leadId ? 'This lead doesn’t exist. It may have been deleted, or the link is wrong.' : null) : null}
        onRetry={onRetry}
      />
      <AlertDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        variant="default"
        icon={RiUserFollowLine}
        title="Convert this lead to a client?"
        description="An existing client with the same phone or email is linked; otherwise a client login is created (it needs an email)."
        confirmLabel="Convert to client"
        pendingLabel="Converting…"
        onConfirm={convert}
      />
    </>
  );
}
