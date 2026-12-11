'use client';

import { useCallback, useInsertionEffect, useRef } from 'react';
import { toast } from '@/components/board/base/toast/toast';
import { useUndoable } from '@/components/admin/kit';
import { leadsApi } from '@/lib/api/staff';
import { leadName, stageOf } from './leadFormat';
import { clearLeadsCache } from './useLeadsData';

/**
 * The inverse of a stage change: the lead's previous stage (and its lost
 * reason, so a lead moved to Lost and back has none again). Client-side
 * undo: PATCH /api/leads/:id with the old values. Side effects of the first
 * change (contacted_at, the owner it took) stay, as the server keeps them.
 */
export function inverseStagePatch(previous) {
  return { stage: previous.stage, lost_reason: previous.lost_reason ?? null };
}

/** The PATCH body for a move to `stage` (Lost needs a reason). */
export function stagePatch(stage, lostReason) {
  return stage === 'lost' ? { stage, lost_reason: lostReason } : { stage };
}

/**
 * useLeadActions({ onLead }): the Leads page's writes (admin redesign S3.4).
 * Every answer is the server's lead, passed to onLead(lead) so the board,
 * the table and the drawer show it; the cached lists are dropped.
 *
 * Returns:
 * - changeStage(lead, stage, lostReason?): optimistic, with an Undo toast
 *   (useUndoable; the inverse PATCHes the previous stage back). Converted
 *   goes through convert(); Lost needs a reason. Resolves { ok }.
 * - save(lead, patch) → the saved lead (throws the server's error).
 * - logContact(lead, channel): Call / WhatsApp / Email, logged on the lead;
 *   a New lead becomes Contacted. Quiet on failure, as before (the link
 *   still opens).
 * - convert(lead) → { lead, created } (throws).
 * - create(values) → the new lead (throws).
 */
export default function useLeadActions({ onLead } = {}) {
  const onLeadRef = useRef(onLead);
  useInsertionEffect(() => {
    onLeadRef.current = onLead;
  });
  const emit = useCallback((lead) => {
    clearLeadsCache();
    if (lead) onLeadRef.current?.(lead);
    return lead;
  }, []);

  const runStage = useUndoable(
    async (lead, stage, lostReason) => {
      const res = await leadsApi.update(lead.id, stagePatch(stage, lostReason));
      return emit(res?.lead ?? null);
    },
    async (_result, previous) => {
      const res = await leadsApi.update(previous.id, inverseStagePatch(previous));
      emit(res?.lead ?? previous);
    },
    {
      apply: (lead, stage, lostReason) =>
        onLeadRef.current?.({ ...lead, stage, ...(stage === 'lost' ? { lost_reason: lostReason } : {}) }),
      rollback: (lead) => onLeadRef.current?.(lead),
      message: (_result, lead, stage) => `${leadName(lead)} moved to ${stageOf(stage).label}.`,
      errorMessage: 'Couldn’t change the stage. Nothing was changed.',
      undoneMessage: 'Stage change undone.',
      undoErrorMessage: 'Couldn’t undo the stage change.',
    },
  );

  const changeStage = useCallback(
    async (lead, stage, lostReason) => {
      if (!lead || !stage || lead.stage === stage) return { ok: false };
      if (stage === 'converted') return { ok: false, reason: 'convert' };
      if (lead.stage === 'converted') {
        toast.error('This lead is already a client; its stage can’t change.');
        return { ok: false };
      }
      const reason = stage === 'lost' ? String(lostReason || lead.lost_reason || '').trim() : '';
      if (stage === 'lost' && !reason) return { ok: false, reason: 'lost_reason' };
      return runStage(lead, stage, reason);
    },
    [runStage],
  );

  const save = useCallback(
    async (lead, patch) => {
      const res = await leadsApi.update(lead.id, patch);
      return emit(res?.lead ?? null);
    },
    [emit],
  );

  const logContact = useCallback(
    (lead, channel) => {
      leadsApi
        .contact(lead.id, channel)
        .then((res) => emit(res?.lead ?? null))
        .catch(() => {});
    },
    [emit],
  );

  const convert = useCallback(
    async (lead) => {
      const res = await leadsApi.convert(lead.id);
      emit(res?.lead ?? null);
      return { lead: res?.lead ?? null, created: Boolean(res?.created) };
    },
    [emit],
  );

  const create = useCallback(
    async (values) => {
      const res = await leadsApi.create(values);
      clearLeadsCache();
      return res?.lead ?? null;
    },
    [],
  );

  return { changeStage, save, logContact, convert, create };
}
