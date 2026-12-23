"use client";
import { AlertCircle, Loader2 } from "lucide-react";
import {
  CLIENT_STATUSES, INTAKE_QUESTIONS, PERSON_QUESTIONS, STATUS_LABEL, peopleAsked, withStoredChoice,
} from "@/lib/sessionCompletionAnswers";

/**
 * The form parts of the therapist's Complete Session window, and the questions of story 5.2
 * made of them. Every field is named by its label, and its error is tied to it. The window
 * sets --window-green, its own green.
 */

const LABEL = "text-[11px] font-bold text-slate-700 uppercase tracking-[0.05em]";
const box = (error) => `w-full px-3 py-2.5 border rounded-xl text-sm transition duration-200 focus:outline-none shadow-sm ${
  error
    ? "border-rose-500 ring-4 ring-rose-500/10"
    : "border-slate-200 focus:border-(--window-green) focus:ring-4 focus:ring-(--window-green)/10"
}`;

/** `form` = { id(field), values, errors, hint(field), disabled, onChange(field, value) }: the window's own state. */
function fieldProps(form, field) {
  const error = form.errors[field];
  const about = [error && `${form.id(field)}-error`, form.hint(field) && `${form.id(field)}-hint`].filter(Boolean);
  return {
    id: form.id(field),
    value: form.values[field] ?? "",
    onChange: (e) => form.onChange(field, e.target.value),
    disabled: form.disabled,
    // Another client's answer must not come up as the browser's suggestion.
    autoComplete: "off",
    "aria-invalid": error ? true : undefined,
    "aria-describedby": about.join(" ") || undefined,
  };
}

export function FieldLabel({ form, field, required = false, optional = false, className = "", children }) {
  return (
    <label htmlFor={form.id(field)} className={`${LABEL} ${className}`}>
      {children}
      {required && <span className="text-rose-500 ml-1" aria-hidden="true">*</span>}
      {optional && <span className="text-slate-400 ml-1 normal-case font-medium">(optional)</span>}
    </label>
  );
}

export function FieldError({ form, field }) {
  if (!form.errors[field]) return null;
  return (
    <p id={`${form.id(field)}-error`} className="text-xs font-semibold text-rose-500 flex items-center gap-1.5">
      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />{form.errors[field]}
    </p>
  );
}

/** Under a box: what is stored for it (savedHint). */
export function FieldHint({ form, field }) {
  const hint = form.hint(field);
  if (!hint) return null;
  return <p id={`${form.id(field)}-hint`} className="text-xs text-slate-500 whitespace-pre-wrap break-words">{hint}</p>;
}

export function TextBox({ form, field, required = false, height = "h-24", ...props }) {
  return (
    <textarea
      {...fieldProps(form, field)}
      aria-required={required || undefined}
      className={`${box(form.errors[field])} ${height} resize-none`}
      {...props}
    />
  );
}

function Choice({ form, field, options, placeholder, className = "" }) {
  return (
    <select {...fieldProps(form, field)} aria-required className={`${box(form.errors[field])} bg-white ${className}`}>
      <option value="">{placeholder}</option>
      {withStoredChoice(options, form.values[field]).map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function Heading({ id, children }) {
  return (
    <div className="flex items-center gap-3">
      <span id={id} className={LABEL}>{children}</span>
      <div className="h-px flex-1 bg-slate-100" />
    </div>
  );
}

const NOTE_LOOK = {
  loading: "flex items-center gap-2 border-slate-200 bg-slate-50 text-slate-600",
  filled: "border-emerald-200 bg-emerald-50 text-emerald-800",
  empty: "border-amber-200 bg-amber-50 text-amber-800",
  failed: "border-amber-200 bg-amber-50 text-amber-800",
};

/** What was filled in. The status element is always there, so a change in it is read out. */
export function PrefillNote({ note }) {
  return (
    <div role="status" className={note ? undefined : "sr-only"}>
      {note && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${NOTE_LOOK[note.tone]}`}>
          {note.tone === "loading" && <Loader2 className="h-3.5 w-3.5 animate-spin text-(color:--window-green)" aria-hidden="true" />}
          {note.text}
        </div>
      )}
    </div>
  );
}

/** Client status, the people's details, then the intake: production's order. */
export default function CompletionQuestions({ form, couple }) {
  return (
    <>
      <div
        role="group"
        aria-labelledby={form.id("client_status")}
        aria-describedby={form.hint("client_status") ? `${form.id("client_status")}-hint` : undefined}
        className="flex flex-wrap items-center gap-2"
      >
        <span id={form.id("client_status")} className={`${LABEL} mr-1`}>{STATUS_LABEL}</span>
        {CLIENT_STATUSES.map((label) => {
          const active = form.values.client_status === label;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => form.onChange("client_status", active ? "" : label)}
              disabled={form.disabled}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                active
                  ? "bg-(--window-green) text-white border-(--window-green)"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          );
        })}
        <FieldHint form={form} field="client_status" />
      </div>

      <div role="group" aria-labelledby={form.id("details")} className="space-y-4">
        <Heading id={form.id("details")}>{couple ? "Both Clients" : "Client Details"}</Heading>
        {peopleAsked(couple).map(({ prefix, heading }) => (
          <div
            key={prefix}
            role={heading ? "group" : undefined}
            aria-labelledby={heading ? form.id(`${prefix}_person`) : undefined}
            className="space-y-2"
          >
            {heading && (
              <div id={form.id(`${prefix}_person`)} className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.08em]">{heading}</div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {PERSON_QUESTIONS.map(({ name, label, options, placeholder }) => {
                const field = `${prefix}_${name}`;
                return (
                  <div key={field} className="space-y-2">
                    <FieldLabel form={form} field={field} required>{label}</FieldLabel>
                    {options
                      ? <Choice form={form} field={field} options={options} placeholder={placeholder} />
                      : <input type="text" {...fieldProps(form, field)} aria-required placeholder={placeholder} className={box(form.errors[field])} />}
                    <FieldError form={form} field={field} />
                    <FieldHint form={form} field={field} />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div role="group" aria-labelledby={form.id("intake")} className="space-y-4 pt-1">
        <Heading id={form.id("intake")}>Intake</Heading>
        {INTAKE_QUESTIONS.map(({ n, field, label, options }) => (
          <div key={field} className="space-y-2">
            <FieldLabel form={form} field={field} required className="leading-relaxed block">
              <span className="text-slate-400 mr-1.5" aria-hidden="true">{n}.</span>{label}
            </FieldLabel>
            {options
              ? <Choice form={form} field={field} options={options} placeholder="Select one" className="max-w-xs" />
              : <TextBox form={form} field={field} required height="h-20" />}
            <FieldError form={form} field={field} />
            <FieldHint form={form} field={field} />
          </div>
        ))}
      </div>
    </>
  );
}
