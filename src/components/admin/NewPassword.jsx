'use client';

import { useRef, useState } from 'react';
import { RiCheckLine, RiFileCopyLine, RiKey2Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Input } from '@/components/board/base/input/input';
import { AlertDialog, Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { toast } from '@/components/board/base/toast/toast';
import { Hint } from '@/components/admin/bookings/forms/fields';
import { newPasswordApi } from '@/lib/api/staff';
import { readRefusal } from '@/lib/passwordReset';
import { isAdminRole } from '@/lib/staffRoles';

/**
 * A new password for somebody who cannot get in (story 5.10), on the pages that list
 * people: Clients, Therapists and People. koott-b makes it; staff see it once and pass it
 * on. It stays in this component's memory until the dialog closes: never in a toast, a
 * log, an address or storage.
 */

/**
 * A one-time password, shown once to pass on (they change it with "Forgot
 * password"). Was a window.prompt.
 */
export function TempPasswordDialog({ password, email, onClose }) {
  const [copied, setCopied] = useState(false);
  return (
    <Modal
      isOpen={Boolean(password)}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false);
          onClose();
        }
      }}
      size="sm"
    >
      <ModalHeader title="Temporary password" description={`${email ? `For ${email}. ` : ''}Copy it now: it is shown only once.`} />
      <ModalBody>
        <div className="flex items-end gap-2">
          <Input aria-label="Temporary password" label="Password" isReadOnly value={password || ''} className="flex-1" fieldClassName="font-mono" />
          <Button
            variant="secondary"
            leadingIcon={copied ? RiCheckLine : RiFileCopyLine}
            onClick={async () => {
              try {
                await navigator.clipboard?.writeText(password);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <Hint className="mt-2">They change it with “Forgot password”.</Hint>
      </ModalBody>
      <ModalFooter>
        <Button
          onClick={() => {
            setCopied(false);
            onClose();
          }}
        >
          Done
        </Button>
      </ModalFooter>
    </Modal>
  );
}

const NO_ANSWER = 'No answer came. The old password may have stopped working already: make a new one again.';
const FAILED = 'Couldn’t make a new password.';

/**
 * May `me` give this person a new password? The superadmin's only the superadmin, an
 * admin's only Admin, a therapist's and other staff's HR too, a client's only Admin. Not one's own: it would
 * end the sign-in that shows it. koott-b decides; this only leaves out what it refuses.
 * @param {{ id?: string, role?: string } | null | undefined} me
 * @param {{ type: 'client' | 'user' | 'psychologist', id?: string, role?: string }} target
 */
export function mayGiveNewPassword(me, { type, id, role }) {
  if (!id || !me?.role) return false;
  if (type !== 'psychologist' && String(me.id) === String(id)) return false;
  if (role === 'superadmin' && me.role !== 'superadmin') return false;
  return isAdminRole(me.role) || (me.role === 'hr' && type !== 'client' && role !== 'admin');
}

/**
 * const newPassword = useNewPassword(user);
 *   newPassword.action({ type, id, role, name }, 'onAction')  the ⋮ menu's item, or null
 *   newPassword.dialogs                                       render once on the page
 */
export function useNewPassword(me) {
  const [asking, setAsking] = useState(null);
  const [made, setMade] = useState(null); // { password, email }
  const busy = useRef(false);

  const make = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const res = await newPasswordApi.make(me.role, asking.type, asking.id);
      if (!res?.tempPassword) throw Object.assign(new Error(NO_ANSWER), { status: 0 });
      setMade({ password: res.tempPassword, email: res.email });
      setAsking(null);
    } catch (err) {
      const unanswered = !err?.status || (err.status >= 502 && err.status <= 504);
      toast.error(unanswered ? NO_ANSWER : readRefusal({ message: err.message, error: err.body?.error }).message || FAILED);
      throw err; // the dialog stays open
    } finally {
      busy.current = false;
    }
  };

  const name = asking?.name || 'this person';
  return {
    action: (target, press = 'onAction') =>
      mayGiveNewPassword(me, target)
        ? { id: 'new-password', label: 'New password…', icon: RiKey2Line, [press]: () => setAsking(target) }
        : null,
    dialogs: (
      <>
        <AlertDialog
          isOpen={Boolean(asking)}
          onOpenChange={(open) => {
            if (!open) setAsking(null);
          }}
          title={`New password for ${name}?`}
          description="The old password stops working, and they are signed out everywhere. You see the new one once, to pass on."
          confirmLabel="New password"
          pendingLabel="Making it…"
          onConfirm={make}
        />
        <TempPasswordDialog password={made?.password} email={made?.email} onClose={() => setMade(null)} />
      </>
    ),
  };
}
