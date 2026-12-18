'use client';

import { useId, useRef, useState } from 'react';
import Image from 'next/image';
import { RiImageAddLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { SpinnerGlyph } from '@/components/board/base/spinner/spinner';
import { toast } from '@/components/board/base/toast/toast';
import { hasSession } from '@/lib/api/session';
import { cmsImageApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { normalizeImageUrl } from '@/lib/urlNormalizer';

/**
 * A page builder's image field (story 16.3c), in place of the old root
 * ImageUpload.jsx: the same upload (POST /counselling/admin/upload-image with
 * image, slug and imageType), checks, words and value (the URL the server
 * answers, as it answered it), on BoardUI parts. Empty, it is an upload zone
 * (BoardUI's dashed look); with a picture, the picture with Change Image and
 * Remove. The file input stays hidden and the buttons open it, as before. The
 * kit's FileUpload is not used: it runs its own upload list and words.
 *
 * Props: currentImageUrl, onImageUpload(url), imageType, slug, label.
 */

const ALLOWED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BYTES = 5 * 1024 * 1024;

export default function ImageField({ currentImageUrl, onImageUpload, imageType, slug, label = 'Upload Image' }) {
  const id = useId();
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(currentImageUrl ? normalizeImageUrl(currentImageUrl) : '');
  const fileInputRef = useRef(null);

  // A new URL from the form (an upload saved, or Remove) replaces the picture shown.
  const [shownUrl, setShownUrl] = useState(currentImageUrl);
  if (currentImageUrl !== shownUrl) {
    setShownUrl(currentImageUrl);
    setPreviewUrl(currentImageUrl ? normalizeImageUrl(currentImageUrl) : '');
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      toast.error('Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('File too large. Maximum size is 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => setPreviewUrl(reader.result);
    reader.readAsDataURL(file);

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('slug', slug);
      formData.append('imageType', imageType);
      if (!hasSession()) throw new Error('Not authenticated. Please log in again.');
      const response = await cmsImageApi.upload(formData);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Upload failed');
      }
      const data = await response.json();
      if (data.success && data.data?.url) {
        setPreviewUrl(normalizeImageUrl(data.data.url));
        onImageUpload(data.data.url); // the URL as the server gave it is what the page saves
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(`Upload failed: ${error.message}`);
      setPreviewUrl(currentImageUrl ? normalizeImageUrl(currentImageUrl) : '');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    setPreviewUrl('');
    onImageUpload('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const pick = () => fileInputRef.current?.click();
  const labelId = `${id}-label`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span id={labelId} className="text-body-medium text-text-primary">
        {label}
      </span>

      {previewUrl ? (
        <div className="flex flex-col gap-2">
          <div className="relative h-48 w-full overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default">
            {/* The picture being uploaded is a data: URL, drawn as it is (normalizeImageUrl would break it). */}
            <Image src={previewUrl.startsWith('data:') ? previewUrl : normalizeImageUrl(previewUrl)} alt="Preview" fill sizes="384px" className="object-contain" />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              size="small"
              className="flex-1"
              disabled={uploading}
              aria-describedby={labelId}
              onClick={pick}
            >
              {uploading ? 'Uploading...' : 'Change Image'}
            </Button>
            <Button type="button" variant="danger" size="small" disabled={uploading} aria-describedby={labelId} onClick={handleRemove}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          id={`${id}-zone`}
          aria-labelledby={`${labelId} ${id}-zone`}
          onClick={pick}
          disabled={uploading}
          className={cx(
            'flex h-32 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border-button-default bg-background-full px-3 text-center outline-none',
            'hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-progress',
          )}
        >
          {uploading ? (
            <>
              <SpinnerGlyph size="md" className="text-accent-700" />
              <span className="text-body-medium text-text-secondary">Uploading...</span>
            </>
          ) : (
            <>
              <RiImageAddLine aria-hidden className="size-6 text-foreground-icon-secondary" />
              <span className="text-body-medium text-text-primary">Click to upload image</span>
              <span className="text-caption-1-regular text-text-secondary">PNG, JPG, WebP, GIF up to 5MB</span>
            </>
          )}
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
        onChange={handleFileSelect}
        className="hidden"
        tabIndex={-1}
        aria-hidden
      />

      {currentImageUrl ? (
        <p className="truncate text-caption-1-regular text-text-secondary" title={currentImageUrl}>
          Current URL: {currentImageUrl}
        </p>
      ) : null}
    </div>
  );
}
