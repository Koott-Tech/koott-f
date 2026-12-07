'use client';

import { RiCloseLine, RiDeleteBinLine, RiEditLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { DetailDrawer } from '@/components/admin/kit';
import { AddMemberPicker } from './TeamForms';
import { isSystemTeam, memberCandidates } from './teamsData';

/**
 * TeamDrawer: one team (`?team=<id>`): its lead, its members (remove one,
 * with Undo; add one from the people list, with Undo), Edit as the primary
 * action and Delete in the ⋮ menu (not for the teams that get automatic
 * tasks). Teams keep no change log, so there is no History section.
 */
export default function TeamDrawer({
  team,
  teamId,
  isOpen,
  onClose,
  isLoading,
  error,
  onRetry,
  people,
  peopleLoading,
  onEdit,
  onDelete,
  onAddMember,
  onRemoveMember,
}) {
  const t = team;
  const system = isSystemTeam(t);

  const sections = t
    ? [
        {
          id: 'lead',
          title: 'Lead',
          content: t.lead ? <span className="text-body-medium">{t.lead.name}</span> : <span className="text-text-tertiary">None yet</span>,
        },
        {
          id: 'members',
          title: `Members (${(t.members || []).length})`,
          content: (
            <div className="flex flex-col gap-3">
              {(t.members || []).length ? (
                <ul aria-label="Members" className="flex flex-col divide-y divide-border-table rounded-xl border border-border-table">
                  {t.members.map((m) => (
                    <li key={m.key} className="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate">{m.name}</span>
                        {t.lead?.key === m.key ? (
                          <Chip variant="caption" color="lime">
                            Lead
                          </Chip>
                        ) : null}
                        {m.type === 'psychologist' ? (
                          <Chip variant="caption" color="soft">
                            Therapist
                          </Chip>
                        ) : null}
                      </span>
                      <IconButton icon={RiCloseLine} size="small" aria-label={`Remove ${m.name}`} onClick={() => onRemoveMember(t, m)} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-text-tertiary">No members yet.</p>
              )}
              <AddMemberPicker people={memberCandidates(people, t)} isLoading={peopleLoading} onAdd={(p) => onAddMember(t, p)} />
            </div>
          ),
        },
      ]
    : [];

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={t ? t.name : undefined}
      aria-label={t ? undefined : 'Team'}
      subtitle={t?.description || undefined}
      chips={t && system ? [{ id: 'auto', label: 'Gets automatic tasks', color: 'blue' }] : null}
      primaryAction={t ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(t) } : undefined}
      menuActions={t && !system ? [{ id: 'delete', label: 'Delete team…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(t) }] : []}
      sections={sections}
      size="md"
      isLoading={!t && isLoading}
      error={!t && !isLoading && teamId ? error || 'This team isn’t on the list.' : null}
      onRetry={onRetry}
    />
  );
}
