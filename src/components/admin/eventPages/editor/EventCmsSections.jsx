'use client';

import { useState } from 'react';
import { RiDeleteBinLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { toast } from '@/components/board/base/toast/toast';
import { Choice, Note, TextInput } from '@/components/admin/cms/builder/fields';
import { adminApi } from '@/lib/api/staff';
import { DescribedText, EditorSection, FilePickButton, ImageUrlField } from './eventFields';
import { EVENT_MODE_OPTIONS, METHOD_OPTIONS, withMaterial, withoutMaterial } from './eventPageForm';

/**
 * The event page's content sections (story 16.3d), in place of the old
 * EventWorkshopCmsForm: Core Event Details, Registration Settings, Event
 * Materials and Certificate Settings, always open, with the old fields,
 * order, words and uploads. `cms` is the merged tree (mergeWorkshopEventCms);
 * each change goes through setCms(updater) as before. A failed upload says
 * the old alert's words in an error toast.
 */
export default function EventCmsSections({ cms, setCms }) {
  const [uploadingByKey, setUploadingByKey] = useState({});
  const patch = (updater) => setCms((prev) => updater(structuredClone(prev)));
  const set = (key) => (v) => patch((p) => ({ ...p, [key]: v }));
  const setUploading = (key, value) => setUploadingByKey((prev) => ({ ...prev, [key]: value }));

  const uploadImageAndApply = async (file, key, applyUrl) => {
    setUploading(key, true);
    try {
      const res = await adminApi.uploadImage(file);
      const imageUrl = res?.data?.url || res?.url;
      if (!imageUrl) {
        throw new Error(res?.message || 'Image upload failed');
      }
      applyUrl(imageUrl);
    } catch (err) {
      toast.error(err?.message || 'Failed to upload image');
    } finally {
      setUploading(key, false);
    }
  };

  const uploadDocumentAndApply = async (file, key, applyUrl) => {
    setUploading(key, true);
    try {
      const res = await adminApi.uploadDocument(file);
      const url = res?.data?.url || res?.url;
      const originalName = res?.data?.filename || res?.filename || file.name;
      if (!url) {
        throw new Error(res?.message || 'Document upload failed');
      }
      applyUrl(url, originalName);
    } catch (err) {
      toast.error(err?.message || 'Failed to upload document');
    } finally {
      setUploading(key, false);
    }
  };

  /** An image field's upload: the uploaded file's address goes into `key`. */
  const imageUpload = (uploadKey, key) => (file) =>
    uploadImageAndApply(file, uploadKey, (url) => patch((p) => ({ ...p, [key]: url })));

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <EditorSection title="Core Event Details (Poster & Info)" sectionKey="core-details">
        <ImageUrlField
          label="Event Poster"
          value={cms.posterUrl}
          onChange={set('posterUrl')}
          uploading={!!uploadingByKey.posterImage}
          onUpload={imageUpload('posterImage', 'posterUrl')}
          placeholder="/events/poster.webp or https://..."
          previewAlt="Poster preview"
        />
        <ImageUrlField
          label="Hero Background Image (Optional)"
          help="Upload a background image for the top of the event page. If left blank, it defaults to the Event Poster."
          value={cms.heroImageUrl}
          onChange={set('heroImageUrl')}
          uploading={!!uploadingByKey.heroImageUrl}
          onUpload={imageUpload('heroImageUrl', 'heroImageUrl')}
        />
        <TextInput label="Topic" value={cms.topic || ''} onChange={set('topic')} />
        <TextInput label="Speaker" value={cms.speaker || ''} onChange={set('speaker')} />
        <TextInput label="Date" value={cms.date || ''} onChange={set('date')} placeholder="e.g. Sat, 18 April 2026" />
        <TextInput label="Time" value={cms.time || ''} onChange={set('time')} placeholder="e.g. 11:00 AM IST" />
        <Choice label="Method" value={cms.method || 'Online'} onChange={set('method')} options={METHOD_OPTIONS} />
      </EditorSection>

      <EditorSection title="Registration Settings" sectionKey="registration-hero">
        <TextInput
          label="Register event slug (API)"
          value={cms.registerEventSlug || ''}
          onChange={set('registerEventSlug')}
          placeholder="MyKoott-summer-workshops-2026"
        />
        <Choice label="Event Mode" value={cms.eventMode || 'online'} onChange={set('eventMode')} options={EVENT_MODE_OPTIONS} />
        {cms.eventMode !== 'online' ? (
          <TextInput
            label="Event Location (for Offline/Hybrid)"
            value={cms.eventLocation ?? ''}
            onChange={set('eventLocation')}
            placeholder="e.g. MyKoott Office, Bangalore"
          />
        ) : null}
        <TextInput
          label="Session join link (Google Meet, Zoom, etc.) — required when published"
          value={cms.sessionJoinUrl ?? ''}
          onChange={set('sessionJoinUrl')}
          placeholder="https://meet.google.com/…"
        />
      </EditorSection>

      <EditorSection title="Event Materials" sectionKey="event-materials">
        <Note className="text-body-regular">
          Upload materials (PDF, DOCX, PPTX) that will be shared with attendees. These will be linked in the Certificate email.
        </Note>
        {(cms.materials || []).length ? (
          <ul className="flex flex-col gap-2">
            {(cms.materials || []).map((m, i) => (
              // The list has no ids; a row is its place in it, as before.
              <li key={i} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-separator-border bg-background-full px-3 py-2">
                <a
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 truncate rounded-sm text-body-medium text-accent-700 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  {m.name}
                </a>
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  className="shrink-0"
                  leadingIcon={RiDeleteBinLine}
                  aria-label={`Remove ${m.name}`}
                  onClick={() => patch((p) => withoutMaterial(p, i))}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <FilePickButton
          accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
          uploading={!!uploadingByKey.eventMaterials}
          label="Upload Material"
          onFile={(file) => uploadDocumentAndApply(file, 'eventMaterials', (url, name) => patch((p) => withMaterial(p, name, url)))}
        />
      </EditorSection>

      <EditorSection title="Certificate Settings" sectionKey="certificate-settings">
        <ImageUrlField
          label="Custom Certificate Template (Optional)"
          help="Upload a custom blank certificate background for this event. Leave blank to use the default Koott template."
          value={cms.certificateTemplateUrl}
          onChange={set('certificateTemplateUrl')}
          uploading={!!uploadingByKey.certificateTemplate}
          onUpload={imageUpload('certificateTemplate', 'certificateTemplateUrl')}
          placeholder="/events/cert_template.png or https://..."
          previewAlt="Template preview"
        />
        <DescribedText
          label="Custom Certificate Paragraph (Optional)"
          help="Use {{participant_name}} as a placeholder for the attendee's name. Leave blank to use the default generated paragraph."
          rows={4}
          value={cms.certificateText || ''}
          onChange={set('certificateText')}
        />
      </EditorSection>
    </div>
  );
}
