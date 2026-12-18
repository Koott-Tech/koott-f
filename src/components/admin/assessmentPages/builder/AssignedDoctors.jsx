'use client';

import { Checkbox } from '@/components/board/base/checkbox/checkbox';
import { Note, SectionHeading, Toggle } from '@/components/admin/cms/builder/fields';
import { MAX_DOCTORS, toggleDoctor } from './assessmentForm';

/**
 * The Assigned Doctors editor (story 16.3c): up to two doctors whose
 * availability the booking calendar combines, and Allow Cash Payment, with
 * the old words and rule (a third can't be ticked until one is unticked).
 */
export default function AssignedDoctors({ form, change, therapists }) {
  const assigned = form.assigned_doctor_ids || [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <SectionHeading title="Assign Doctors for Assessment Booking" />
        <Note>Select up to 2 doctors. Their availability will be combined in the booking calendar.</Note>
      </div>
      {therapists.length === 0 ? (
        <div className="rounded-xl bg-status-yellow-background p-4">
          <p className="text-body-regular text-status-yellow-text">No doctors available. Please add doctors first in the Doctors section.</p>
        </div>
      ) : (
        <>
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto" aria-label="Doctors">
            {therapists.map((doc) => {
              const isSelected = assigned.includes(doc.id);
              return (
                <li key={doc.id} className="rounded-xl border border-separator-border p-3">
                  <Checkbox
                    isSelected={isSelected}
                    isDisabled={!isSelected && assigned.length >= MAX_DOCTORS}
                    onChange={(on) => change('assigned_doctor_ids', toggleDoctor(form.assigned_doctor_ids || [], doc.id, on))}
                    className="w-full items-start"
                  >
                    <span className="flex flex-col">
                      <span className="text-body-medium text-text-primary">
                        {doc.first_name} {doc.last_name}
                      </span>
                      <span className="text-caption-1-regular text-text-secondary">{doc.area_of_expertise?.join(', ') || 'No specialties'}</span>
                    </span>
                  </Checkbox>
                </li>
              );
            })}
          </ul>
          {assigned.length === MAX_DOCTORS ? (
            <p className="text-caption-1-medium text-status-yellow-text">Maximum 2 doctors selected. Uncheck one to select another.</p>
          ) : null}
          {assigned.length > 0 ? (
            <p className="rounded-lg bg-status-blue-background px-2 py-1.5 text-caption-1-medium text-status-blue-text">
              Selected: {assigned.length} of 2 doctors
            </p>
          ) : null}
          <div className="border-t border-separator-border pt-4">
            <Toggle
              label="Allow Cash Payment"
              description="Enable cash payment option in booking calendar"
              checked={form.allow_cash_payment || false}
              onChange={(on) => change('allow_cash_payment', on)}
            />
          </div>
        </>
      )}
    </div>
  );
}
