"use client";

import { useId, useState } from "react";
import { RiEyeLine, RiEyeOffLine, RiLockUnlockLine } from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { FIELD } from "@/components/admin/kit/pageUi";

/**
 * The private-notes password prompt for the screens that had none (story 11.1):
 * the client history's "Unlock to view" and the Session Details "Show". Same
 * words as the Session Notes prompt ("Unlock Private Notes", Password, Cancel,
 * Unlock). `onUnlock(password)` checks it on the server and resolves when the
 * notes are open; a throw shows its message under the field.
 */
export default function PrivateNotesUnlockPrompt({ open, ...props }) {
  // Mounted only while open, so each opening starts with an empty field.
  return open ? <UnlockForm {...props} /> : null;
}

function UnlockForm({ onCancel, onUnlock, error: outsideError = "" }) {
  const titleId = useId();
  const [password, setPassword] = useState("");
  const [showPlain, setShowPlain] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    if (!password) { setError("Enter your password"); return; }
    setSubmitting(true);
    setError("");
    try {
      await onUnlock(password);
      setPassword("");
    } catch (err) {
      setError(err?.message || "Incorrect password");
    } finally {
      setSubmitting(false);
    }
  };

  const shown = error || outsideError;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-950/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full max-w-sm rounded-xl bg-background-full p-6 shadow-xl">
        <form onSubmit={submit} className="flex flex-col gap-3">
          <h2 id={titleId} className="mb-2 text-body-semibold text-text-primary">Unlock Private Notes</h2>
          <div className="relative">
            <input
              type={showPlain ? "text" : "password"}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              aria-label="Password"
              className={`${FIELD} w-full pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPlain((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-text-tertiary hover:text-text-secondary"
              tabIndex={-1}
              aria-label={showPlain ? "Hide password" : "Show password"}
            >
              {showPlain ? <RiEyeOffLine className="size-3.5" aria-hidden /> : <RiEyeLine className="size-3.5" aria-hidden />}
            </button>
          </div>
          {shown ? <p className="text-caption-1-regular text-text-destructive" role="alert">{shown}</p> : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="small" onClick={onCancel}>Cancel</Button>
            <Button type="submit" size="small" leadingIcon={RiLockUnlockLine} disabled={submitting}>
              {submitting ? "..." : "Unlock"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
