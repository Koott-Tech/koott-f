"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FocusScope } from "react-aria";
import { X, FileText, Calendar, Loader2, User, AlertCircle, Lock, Unlock, Eye, EyeOff, Paperclip, Trash2 } from "lucide-react";
import { AlertDialog } from "@/components/board/base/modal/modal";
import { psychologistApi } from "@/lib/api/staff";
import { saveTries } from "@/lib/completionFailure";
import { hasPrivateNotes, unlockPrivateNotes } from "@/lib/privateNotes";
import {
  EMPTY_ANSWERS, OPERATIONS_LABEL, OPERATIONS_PLACEHOLDER, PREFILL_FAILED, PREFILL_LOADING,
  completionAnswers, completionTexts, isCoupleSession, missingAnswers, ownAnswers, prefillAnswers, prefillNote, prefilledDetails, unchangedAnswers,
  privateNotesSaved, savedFiles, savedHint, shownAs,
} from "@/lib/sessionCompletionAnswers";
import CompletionQuestions, { FieldError, FieldHint, FieldLabel, PrefillNote, TextBox } from "./CompletionQuestions";

/** The session's day as the date field takes it (the UTC day), or "". */
function scheduledDay(session) {
  const d = session?.scheduled_date ? new Date(session.scheduled_date) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().split("T")[0] : "";
}

/** The texts a therapist may leave empty. */
const OPTIONAL_TEXTS = ["summary", "report", "summary_notes"];

/**
 * The Complete Session window. Each opening, and each session, is a new form: nothing typed,
 * filled in, uploaded or unlocked for one client can reach another client's form, however
 * late its answer comes.
 */
export default function SessionCompletionModal({ isOpen, ...props }) {
  if (!isOpen) return null;
  return (
    // Tab stays in the window, and focus goes back to the button that opened it.
    <FocusScope contain restoreFocus>
      <CompletionWindow key={props.session?.id ?? "none"} {...props} />
    </FocusScope>
  );
}

function CompletionWindow({
  onClose,
  session,
  onSubmit,
  wide = false,
  /** When true (e.g. admin), summary, report, and private notes are optional */
  fieldsOptional = false,
  /**
   * Ask the questions of story 5.2 and fill in what is known. onSubmit then also gets
   * `answers`, ready to send. Off for assessment sessions, which have no place to keep them.
   */
  askQuestions = false,
}) {
  const formId = useId();
  const titleId = useId();
  const idOf = useCallback((field) => `${formId}-${field}`, [formId]);
  const couple = askQuestions && isCoupleSession(session);

  const [formData, setFormData] = useState(() => ({
    ...EMPTY_ANSWERS,
    summary: "",
    report: "",
    summary_notes: "",
    completion_date: scheduledDay(session),
    attachments: [],
  }));

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    typed.current.add("attachments");
    setIsUploading(true);
    setUploadError("");

    try {
      let uploadRes;
      if (fieldsOptional) {
        const { adminApi } = await import("@/lib/api/staff");
        uploadRes = await adminApi.uploadImage(file, { bucket: 'session-attachments' });
      } else {
        uploadRes = await psychologistApi.uploadAttachment(file);
      }

      if (uploadRes?.success) {
        setFormData(prev => ({
          ...prev,
          attachments: [...(prev.attachments || []), { url: uploadRes.url, filename: uploadRes.filename || file.name }]
        }));
      } else {
        setUploadError(uploadRes?.error || uploadRes?.message || "Failed to upload file");
      }
    } catch (err) {
      console.error("Upload error:", err);
      setUploadError(err.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAttachment = (indexToRemove) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, idx) => idx !== indexToRemove)
    }));
  };

  // Private note password lock state
  const [hasPassword, setHasPassword] = useState(null); // null = loading, true/false after check
  const [privateUnlocked, setPrivateUnlocked] = useState(false);
  const [showUnlockPrompt, setShowUnlockPrompt] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const [unlockSubmitting, setUnlockSubmitting] = useState(false);
  const [showUnlockPasswordPlain, setShowUnlockPasswordPlain] = useState(false);

  // Check if a password is set
  useEffect(() => {
    if (fieldsOptional) return undefined;
    let open = true;
    psychologistApi.getPrivateNotePasswordStatus()
      .then((r) => { if (open) setHasPassword(!!r?.data?.hasPassword); })
      .catch(() => { if (open) setHasPassword(false); });
    return () => { open = false; };
  }, [fieldsOptional]);

  // Keyboard and screen reader start in the window.
  const windowRef = useRef(null);
  useEffect(() => { windowRef.current?.focus({ preventScroll: true }); }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveNote, setSaveNote] = useState(null); // { saved, text } after a save that did not go through
  const [tries] = useState(saveTries);
  const sending = useRef(false);

  // Focus goes to a field by its name once the page shows its new state: after Complete,
  // to the first unanswered question, with its error beside it.
  const [focusOn, setFocusOn] = useState(null);
  useEffect(() => {
    const el = focusOn && document.getElementById(idOf(focusOn.field));
    if (!el) return;
    el.scrollIntoView?.({ block: "center" });
    el.focus({ preventScroll: true });
  }, [focusOn, idOf]);

  // What the therapist answered, or emptied again: the pre-fill leaves these alone, a tap
  // beside the window does not close it over them (the form is long, a stray tap is easy),
  // and the close button and Go Back ask first, as the admin's form does.
  const typed = useRef(new Set());
  // What is stored: `filled` is in the form, `unseen` is not, as those fields had been typed in.
  const [stored, setStored] = useState({ filled: {}, unseen: {}, own: {}, files: [], privateNotes: false });
  // Of what was filled in, the details koott-b may replace.
  const prefilled = useRef(null);
  const [askDiscard, setAskDiscard] = useState(false);
  const wouldLose = () => askQuestions && typed.current.size > 0;
  const handleTapOutside = () => {
    if (isSubmitting || wouldLose()) return;
    onClose();
  };
  const handleClose = () => {
    if (wouldLose()) setAskDiscard(true);
    else onClose();
  };

  const handleInputChange = (field, value) => {
    typed.current.add(field);
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  // The client's details and, for a follow-up, this therapist's last answers. The form can be
  // used, and sent, while this loads and when it fails.
  const [note, setNote] = useState(askQuestions ? { tone: "loading", text: PREFILL_LOADING } : null);
  const sessionId = session?.id;
  useEffect(() => {
    if (!askQuestions || !sessionId) return undefined;
    let open = true;
    psychologistApi.getCompletionPrefill(sessionId)
      .then((data) => {
        if (!open) return;
        const answers = prefillAnswers(data, { couple, sessionId });
        const kept = new Set(typed.current);
        const details = prefilledDetails(data, { typed: kept });
        if (Object.keys(details).length) prefilled.current = details;
        const filled = Object.fromEntries(Object.entries(answers).filter(([field]) => !kept.has(field)));
        const own = ownAnswers(data, answers);
        setStored((prev) => ({
          filled: { ...prev.filled, ...filled },
          unseen: Object.fromEntries(Object.entries(own).filter(([field]) => kept.has(field))),
          own,
          files: savedFiles(data),
          privateNotes: privateNotesSaved(data),
        }));
        setFormData((prev) => ({ ...prev, ...Object.fromEntries(Object.entries(filled).map(([field, v]) => [field, shownAs(field, v)])) }));
        setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([field]) => !(field in filled))));
        setNote(prefillNote({ data, answers, typed: kept, couple }));
      })
      .catch(() => { if (open) setNote({ tone: "failed", text: PREFILL_FAILED }); });
    return () => { open = false; };
  }, [askQuestions, sessionId, couple]);

  const validateForm = () => {
    let missing = {};
    if (askQuestions) missing = { ...missingAnswers(formData, { couple }), ...(!formData.completion_date && { completion_date: "Required" }) };
    // "Message to operations" is required
    else if (!fieldsOptional && !formData.message_to_operations.trim()) missing = { message_to_operations: "Required" };
    setErrors(missing);
    const [first] = Object.keys(missing);
    if (first) setFocusOn({ field: first });
    return !first;
  };

  const handleSubmit = async () => {
    // A file still on its way would be left out.
    if (sending.current || isUploading || !validateForm()) return;
    const sendNotes = (privateUnlocked || fieldsOptional) && formData.summary_notes !== stored.filled.summary_notes;
    const unchanged = askQuestions ? unchangedAnswers(formData, stored) : [];
    sending.current = true;
    setIsSubmitting(true);
    setSaveNote(null);
    try {
      await onSubmit({
        ...formData,
        ...(askQuestions && {
          answers: {
            ...completionAnswers(formData, { couple, filled: stored.filled }),
            ...(prefilled.current && { prefilled: prefilled.current }),
            ...(unchanged.length && { unchanged }),
          },
        }),
        // Private notes go only from an unlocked form (story 11.1), and only when they were
        // changed in it; koott-b keeps the ones it has when none are sent.
        summary: "",
        report: "",
        summary_notes: undefined,
        ...completionTexts(sendNotes ? formData : { ...formData, summary_notes: "" }, { filled: stored.filled }),
      });
      onClose();
    } catch (error) {
      // Only the message is shown and nothing is logged: the error may carry what was typed.
      setSaveNote(tries.read(error));
      setFocusOn({ field: "complete" }); // the button, which lost focus while it was off
    } finally {
      sending.current = false;
      setIsSubmitting(false);
    }
  };

  const form = {
    id: idOf, values: formData, errors, disabled: isSubmitting, onChange: handleInputChange,
    // A follow-up's status is only proposed; one of this session's own is stored.
    hint: (field) => savedHint(field, formData[field], { ...stored, required: field === "client_status" ? !stored.own.client_status : !OPTIONAL_TEXTS.includes(field) }),
  };

  const handleUnlockSubmit = async (e) => {
    e?.preventDefault();
    if (!unlockPassword) {
      setUnlockError("Enter your password");
      return;
    }
    setUnlockSubmitting(true);
    setUnlockError("");
    try {
      // The password is checked on the server; a session that already has private
      // notes shows them (read from koott-b) once unlocked (story 11.1).
      // Until the pre-fill is in, or when it failed, only koott-b knows whether there are any:
      // an empty box would let new ones replace them unseen.
      const unknown = askQuestions && note !== null && ["loading", "failed"].includes(note.tone);
      const r = await unlockPrivateNotes(unlockPassword, unknown || hasPrivateNotes(session) || stored.privateNotes ? session.id : null);
      if (r.locked) {
        setUnlockError(r.message || "Incorrect password");
      } else {
        if (r.notes) {
          setFormData((prev) => ({ ...prev, summary_notes: prev.summary_notes || r.notes }));
          setStored((prev) => ({ ...prev, filled: { ...prev.filled, summary_notes: r.notes } }));
        }
        setPrivateUnlocked(true);
        setFocusOn({ field: "summary_notes" }); // the prompt that had focus is gone
        setShowUnlockPrompt(false);
        setUnlockPassword("");
      }
    } catch (err) {
      setUnlockError(err?.message || "Incorrect password");
    } finally {
      setUnlockSubmitting(false);
    }
  };

  const formatSessionTime = () => {
    if (!session?.scheduled_time) return "";
    const [hours, minutes] = session.scheduled_time.split(":");
    const hour = parseInt(hours, 10);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minutes || "00"} ${ampm}`;
  };

  const summaryField = (
    <div className="space-y-2">
      <div className="flex flex-col gap-1">
        <FieldLabel form={form} field="summary" optional={!fieldsOptional}>Visible to Client</FieldLabel>
        <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md self-start">Will be sent to client via WhatsApp</span>
      </div>
      <TextBox form={form} field="summary" placeholder="Warm summary the client will receive…" />
      <FieldHint form={form} field="summary" />
    </div>
  );

  const reportField = (
    <div className="space-y-2">
      <div className="flex flex-col gap-1">
        <FieldLabel form={form} field="report" optional>Message to other therapist</FieldLabel>
        {/* Beside "Visible to Client": lines the two boxes up */}
        {!askQuestions && <span className="text-[10px] px-2 py-0.5 border border-transparent self-start opacity-0 pointer-events-none select-none" aria-hidden="true">Spacer</span>}
      </div>
      <TextBox form={form} field="report" placeholder="Observations and clinical notes for other therapists..." />
      <FieldHint form={form} field="report" />
    </div>
  );

  const attachments = (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-3">
        <label className="relative flex focus-within:ring-2 focus-within:ring-(--window-green) items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors shadow-sm">
          <Paperclip className="h-3.5 w-3.5 text-slate-500" />
          Attach file
          <input
            type="file"
            onChange={handleFileUpload}
            disabled={isUploading || isSubmitting}
            className="sr-only"
          />
        </label>
        {isUploading && (
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin text-[#025545]" />
            Uploading...
          </span>
        )}
      </div>
      {uploadError && <p role="alert" className="text-xs text-rose-500">{uploadError}</p>}

      {/* List of Attachments: the stored ones, which stay, then the new ones */}
      {(stored.files.length > 0 || formData.attachments.length > 0) && (
        <div className="space-y-1 pt-1">
          {stored.files.map((att, idx) => (
            <div key={`saved-${idx}`} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs">
              <span className="font-medium text-slate-700 truncate max-w-[200px]" title={att.filename}>{att.filename}</span>
              <span className="p-1 text-slate-500">Saved</span>
            </div>
          ))}
          {formData.attachments.map((att, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100 text-xs">
              <span className="font-medium text-slate-700 truncate max-w-[200px]" title={att.filename}>{att.filename}</span>
              <button
                type="button"
                onClick={() => handleRemoveAttachment(idx)}
                aria-label={`Remove ${att.filename}`}
                className="p-1 text-slate-400 hover:text-rose-500 rounded-md transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 transition duration-300">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={handleTapOutside} aria-hidden="true" />
      <div
        ref={windowRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative w-full max-h-[90dvh] flex flex-col rounded-3xl bg-white shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-white/20 overflow-hidden outline-none [--window-green:#025545] ${wide ? "max-w-4xl" : "max-w-2xl"}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-slate-100 bg-gradient-to-r from-[#025545] to-[#189e4f] flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md text-white shadow-inner">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <div className="text-lg font-bold text-white tracking-tight leading-tight" id={titleId} role="heading" aria-level={1}>Complete Session</div>
              <p className="text-xs text-white/70 mt-1 font-medium">
                {fieldsOptional ? "Review details and mark as finished." : "Submit session summary and findings"}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleClose} className="p-2 rounded-xl text-white/60 hover:bg-white/10 hover:text-white transition" disabled={isSubmitting} aria-label="Close">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {session && (
            <div className="px-8 pt-6">
              <div className="flex items-center gap-6 text-sm font-semibold text-slate-700 bg-slate-50 px-5 py-3 rounded-xl border border-slate-100">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-slate-400" />
                  {session.client?.first_name} {session.client?.last_name}
                </div>
                <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  {session.scheduled_date ? new Date(session.scheduled_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"} · {formatSessionTime() || "—"}
                </div>
              </div>
            </div>
          )}
          {/* Only the button completes: Enter in a one-line box would finish a half-filled session. */}
          <form id="session-completion-form" onSubmit={(e) => e.preventDefault()} className="px-8 py-6 space-y-6">
            {askQuestions ? (
              <>
                <PrefillNote note={note} />
                <CompletionQuestions form={form} couple={couple} />
                {summaryField}
                {reportField}
                <div className="space-y-2">
                  <FieldLabel form={form} field="message_to_operations" required>{OPERATIONS_LABEL}</FieldLabel>
                  <TextBox form={form} field="message_to_operations" required placeholder={OPERATIONS_PLACEHOLDER} />
                  <FieldError form={form} field="message_to_operations" />
                  <FieldHint form={form} field="message_to_operations" />
                  {attachments}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {summaryField}
                  {reportField}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <FieldLabel form={form} field="client_opening_statement" optional>Client Opening Statement</FieldLabel>
                    <TextBox form={form} field="client_opening_statement" placeholder="Client's opening statement or description of issue..." />
                  </div>
                  <div className="space-y-2">
                    <FieldLabel form={form} field="message_to_operations" required={!fieldsOptional}>Message to operation</FieldLabel>
                    <TextBox form={form} field="message_to_operations" required={!fieldsOptional} placeholder="Message regarding booking, payments, or scheduling issues..." />
                    <FieldError form={form} field="message_to_operations" />
                    {attachments}
                  </div>
                </div>
              </>
            )}

            {/* Private Notes — full width below, password-locked */}
            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label htmlFor={idOf("summary_notes")} className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em] flex items-center gap-1.5">
                  Therapist Notes — Only Visible to You <span className="text-slate-400 ml-1 normal-case font-medium">(optional)</span>
                </label>
                {!fieldsOptional && hasPassword === false && (
                  <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                    Set a private-notes password from the sessions header first
                  </span>
                )}
              </div>
              <div className={`relative overflow-hidden rounded-xl border bg-white transition duration-200 ${
                errors.summary_notes
                  ? "border-rose-500 ring-4 ring-rose-500/10"
                  : "border-slate-200 focus-within:border-[#025545] focus-within:ring-4 focus-within:ring-[#025545]/10"
              }`}>
                {!privateUnlocked && !fieldsOptional && (
                  <>
                    <div className="absolute inset-0 p-4 space-y-3 blur-[4px] opacity-40 select-none pointer-events-none bg-slate-50">
                      {formData.summary_notes ? (
                        <div className="text-sm text-slate-800 whitespace-pre-wrap">{formData.summary_notes}</div>
                      ) : (
                        <>
                          <div className="h-2 bg-slate-400 rounded w-3/4 mt-1"></div>
                          <div className="h-2 bg-slate-400 rounded w-full"></div>
                          <div className="h-2 bg-slate-400 rounded w-5/6"></div>
                          <div className="h-2 bg-slate-400 rounded w-1/2"></div>
                        </>
                      )}
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[1px] z-10">
                      {hasPassword ? (
                        <button
                          type="button"
                          onClick={() => setShowUnlockPrompt(true)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#025545] text-white text-xs font-semibold shadow-lg hover:bg-[#012f23] transition-colors"
                        >
                          <Unlock className="h-4 w-4" />
                          Unlock to type
                        </button>
                      ) : hasPassword === false ? (
                        <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm">
                          <Lock className="inline h-3.5 w-3.5 mr-1 text-amber-600" />
                          Set a private-notes password to type here
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400">Checking…</div>
                      )}
                    </div>
                  </>
                )}
                <textarea
                  id={idOf("summary_notes")}
                  value={formData.summary_notes}
                  onChange={(e) => handleInputChange("summary_notes", e.target.value)}
                  placeholder={privateUnlocked || fieldsOptional ? "Private clinical observations only you can read…" : ""}
                  className={`w-full h-28 px-3 py-2.5 resize-none text-sm bg-transparent focus:outline-none ${
                    (!privateUnlocked && !fieldsOptional) ? "opacity-0 select-none pointer-events-none" : ""
                  }`}
                  disabled={isSubmitting || (!privateUnlocked && !fieldsOptional)}
                  aria-describedby={form.hint("summary_notes") ? `${idOf("summary_notes")}-hint` : undefined}
                />
              </div>
              <FieldHint form={form} field="summary_notes" />
              {privateUnlocked && (
                <p className="text-[10px] text-emerald-600 flex items-center gap-1"><Unlock className="h-3 w-3" /> Unlocked for this session</p>
              )}
              {errors.summary_notes && <p className="text-xs font-semibold text-rose-500 flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" />{errors.summary_notes}</p>}
            </div>

            {/* Completion date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label htmlFor={idOf("completion_date")} className="text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]">
                  Actual Completion Date <span className="text-rose-500 ml-1">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <input
                    id={idOf("completion_date")}
                    type="date"
                    value={formData.completion_date}
                    onChange={(e) => handleInputChange("completion_date", e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 border rounded-xl text-sm transition duration-200 focus:outline-none shadow-sm border-slate-200 focus:border-[#025545] focus:ring-4 focus:ring-[#025545]/10"
                    disabled={isSubmitting}
                    required
                    aria-invalid={errors.completion_date ? true : undefined}
                    aria-describedby={errors.completion_date ? `${idOf("completion_date")}-error` : undefined}
                  />
                </div>
                <FieldError form={form} field="completion_date" />
              </div>
            </div>
          </form>
        </div>

        {saveNote && (
          <p role="alert" className={`flex-shrink-0 border-t px-8 py-3 text-xs font-semibold ${saveNote.saved ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-100 bg-rose-50 text-rose-700"}`}>
            {saveNote.text}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end gap-4 px-8 py-5 border-t border-slate-100 bg-slate-50/50 flex-shrink-0">
          <button type="button" onClick={handleClose} className="px-5 py-2 text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition" disabled={isSubmitting}>
            Go Back
          </button>
          <button
            type="button"
            id={idOf("complete")}
            onClick={handleSubmit}
            disabled={isSubmitting || isUploading}
            className="px-6 py-2 text-sm font-bold text-white bg-gradient-to-r from-[#025545] to-[#189e4f] hover:shadow-lg rounded-xl transition disabled:opacity-50 flex items-center gap-2"
          >
            {isSubmitting ? (<><Loader2 className="h-4 w-4 animate-spin" />Finalizing…</>) : isUploading ? "Uploading…" : "Complete Session"}
          </button>
        </div>

        <AlertDialog
          isOpen={askDiscard}
          onOpenChange={setAskDiscard}
          title="Discard changes?"
          description="Your changes haven’t been saved."
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          onConfirm={onClose}
        />

        {/* Unlock password prompt */}
        {showUnlockPrompt && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm mx-4 p-6">

              <p className="text-xs text-slate-500 mb-4">Enter your private-notes password to view and edit private notes for this session.</p>
              <form onSubmit={handleUnlockSubmit} className="space-y-3">
                <div className="relative">
                  <input
                    type={showUnlockPasswordPlain ? "text" : "password"}
                    autoFocus
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder="Password"
                    aria-label="Password"
                    className="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#025545] focus:ring-2 focus:ring-[#025545]/10"
                  />
                  <button type="button" onClick={() => setShowUnlockPasswordPlain((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700" tabIndex={-1}>
                    {showUnlockPasswordPlain ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                {unlockError && <p className="text-xs text-rose-500 flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5" />{unlockError}</p>}
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => { setShowUnlockPrompt(false); setUnlockPassword(""); setUnlockError(""); }} className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
                  <button type="submit" disabled={unlockSubmitting} className="px-3 py-1.5 text-xs font-semibold text-white bg-[#025545] hover:bg-[#012f23] rounded-lg disabled:opacity-50 flex items-center gap-1.5">
                    {unlockSubmitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Unlock className="h-3 w-3" />}
                    Unlock
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
