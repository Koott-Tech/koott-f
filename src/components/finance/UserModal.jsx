"use client";

/**
 * Add or edit a client account (Finance → Users), in a BoardUI modal since
 * story 16.2 (it was components/UserModal.jsx). Same fields, checks, words
 * and the same body to onSave.
 */
import { useEffect, useId, useState } from "react";
import { RiEyeLine, RiEyeOffLine, RiLockLine, RiMailLine, RiUserLine } from "@remixicon/react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/board/base/modal/modal";
import { Button } from "@/components/board/base/buttons/button";
import { FIELD, LABEL } from "@/components/admin/kit/pageUi";
import { cx } from "@/lib/board/cx";

const COUNTRY_CODES = [
  { value: '__custom', label: 'Custom' },
  { value: '+91', label: '🇮🇳 +91' },
  { value: '+1', label: '🇺🇸 +1' },
  { value: '+44', label: '🇬🇧 +44' },
  { value: '+971', label: '🇦🇪 +971' },
  { value: '+966', label: '🇸🇦 +966' },
  { value: '+65', label: '🇸🇬 +65' },
  { value: '+60', label: '🇲🇾 +60' },
  { value: '+61', label: '🇦🇺 +61' },
  { value: '+64', label: '🇳🇿 +64' },
  { value: '+27', label: '🇿🇦 +27' },
  { value: '+33', label: '🇫🇷 +33' },
  { value: '+49', label: '🇩🇪 +49' },
  { value: '+39', label: '🇮🇹 +39' },
  { value: '+34', label: '🇪🇸 +34' },
  { value: '+31', label: '🇳🇱 +31' },
  { value: '+32', label: '🇧🇪 +32' },
  { value: '+41', label: '🇨🇭 +41' },
  { value: '+46', label: '🇸🇪 +46' },
  { value: '+47', label: '🇳🇴 +47' },
  { value: '+45', label: '🇩🇰 +45' },
  { value: '+358', label: '🇫🇮 +358' },
  { value: '+351', label: '🇵🇹 +351' },
  { value: '+353', label: '🇮🇪 +353' },
  { value: '+48', label: '🇵🇱 +48' },
  { value: '+420', label: '🇨🇿 +420' },
  { value: '+36', label: '🇭🇺 +36' },
  { value: '+40', label: '🇷🇴 +40' },
  { value: '+7', label: '🇷🇺 +7' },
  { value: '+81', label: '🇯🇵 +81' },
  { value: '+82', label: '🇰🇷 +82' },
  { value: '+86', label: '🇨🇳 +86' },
  { value: '+852', label: '🇭🇰 +852' },
  { value: '+886', label: '🇹🇼 +886' },
  { value: '+66', label: '🇹🇭 +66' },
  { value: '+62', label: '🇮🇩 +62' },
  { value: '+63', label: '🇵🇭 +63' },
  { value: '+84', label: '🇻🇳 +84' },
  { value: '+880', label: '🇧🇩 +880' },
  { value: '+94', label: '🇱🇰 +94' },
  { value: '+92', label: '🇵🇰 +92' },
  { value: '+977', label: '🇳🇵 +977' },
  { value: '+95', label: '🇲🇲 +95' },
  { value: '+855', label: '🇰🇭 +855' },
  { value: '+856', label: '🇱🇦 +856' },
  { value: '+673', label: '🇧🇳 +673' },
  { value: '+670', label: '🇹🇱 +670' },
];

const PRESET_COUNTRY_CODES = new Set(COUNTRY_CODES.filter(c => c.value !== '__custom').map(c => c.value));

const normalizeCountryCode = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  return digits ? `+${digits}` : '';
};

function parsePhoneForEdit(fullPhone) {
  const str = (fullPhone || '').trim();
  if (!str) return { country_code: '+91', phone: '' };
  if (!str.startsWith('+')) return { country_code: '+91', phone: str.replace(/\D/g, '') };
  const codes = COUNTRY_CODES.map((c) => c.value).sort((a, b) => b.length - a.length);
  for (const code of codes) {
    if (str.startsWith(code)) {
      const rest = str.slice(code.length).replace(/\D/g, '');
      return { country_code: code, phone: rest };
    }
  }
  const customMatch = str.match(/^(\+\d{1,4})(.*)$/);
  if (customMatch) {
    return { country_code: customMatch[1], phone: customMatch[2].replace(/\D/g, '') };
  }
  return { country_code: '+91', phone: str.replace(/\D/g, '') };
}

export default function UserModal({ isOpen, onClose, onSave, user = null, mode = 'add' }) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    country_code: '+91',
    phone: '',
    child_name: '',
    child_age: '',
    password: '',
    role: 'client',
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (mode === 'edit' && user) {
        const fullPhone = user.phone || user.phone_number || user.profile?.phone_number || '';
        const { country_code, phone } = parsePhoneForEdit(fullPhone);
        let firstName = '';
        let lastName = '';
        if (user.name) {
          const nameParts = user.name.split(' ');
          firstName = nameParts[0] || '';
          lastName = nameParts.slice(1).join(' ') || '';
        } else {
          firstName = user.firstName || user.first_name || '';
          lastName = user.lastName || user.last_name || '';
        }
        const profile = user.profile || user;
        setFormData({
          firstName,
          lastName,
          email: user.email || '',
          country_code,
          phone,
          child_name: profile.child_name || '',
          child_age: profile.child_age != null ? String(profile.child_age) : '',
          password: '',
          role: user.role || 'client',
          is_active: user.is_active !== false
        });
      } else {
        setFormData({
          firstName: '',
          lastName: '',
          email: '',
          country_code: '+91',
          phone: '',
          child_name: '',
          child_age: '',
          password: '',
          role: 'client',
          is_active: true
        });
      }
      setError('');
      setShowPassword(false);
    }
  }, [isOpen, user, mode]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validate required fields
      if (!formData.firstName || !formData.email) {
        setError('Please fill in all required fields (First Name, Email)');
        setLoading(false);
        return;
      }

      // For add mode, password is required
      if (mode === 'add' && !formData.password) {
        setError('Password is required for new users');
        setLoading(false);
        return;
      }

      // Transform form data to match API expectations
      const resolvedRole =
        mode === 'edit' && user && user.role ? user.role : 'client';

      const fullPhone = normalizeCountryCode(formData.country_code) + (formData.phone || '').replace(/\D/g, '');
      const userData = {
        firstName: formData.firstName,
        lastName: formData.lastName || '',
        email: formData.email.trim().toLowerCase(),
        phone: fullPhone,
        child_name: formData.child_name?.trim() || undefined,
        child_age: formData.child_age !== '' ? formData.child_age : undefined,
        role: resolvedRole,
        is_active: formData.is_active,
        ...(mode === 'add' && { password: formData.password }),
        ...(mode === 'edit' && formData.password?.trim() && { password: formData.password.trim() }),
        ...(mode === 'edit' && user && { id: user.id })
      };

      await onSave(userData);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save user');
      console.error('Error saving user:', err);
    } finally {
      setLoading(false);
    }
  };

  const formId = useId();
  const labelClass = cx(LABEL, 'mb-1.5 block');
  const inputClass = cx(FIELD, 'h-10 w-full');

  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => { if (!open && !loading) onClose(); }} size="md">
      <ModalHeader title={mode === 'add' ? 'Add User' : 'Edit Profile'} />
      <ModalBody>
        <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-5 pt-2">
          {error && (
            <div role="alert" className="rounded-lg bg-notification-error-background px-4 py-3 text-body-regular text-notification-error-foreground">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-first`} className={labelClass}>
                First Name <span className="text-text-destructive">*</span>
              </label>
              <div className="relative">
                <RiUserLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
                <input
                  id={`${formId}-first`}
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                  placeholder="John"
                  className={cx(inputClass, 'pl-9')}
                />
              </div>
            </div>
            <div>
              <label htmlFor={`${formId}-last`} className={labelClass}>
                Last Name
              </label>
              <div className="relative">
                <RiUserLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
                <input
                  id={`${formId}-last`}
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Doe"
                  className={cx(inputClass, 'pl-9')}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-email`} className={labelClass}>
              Email <span className="text-text-destructive">*</span>
            </label>
            <div className="relative">
              <RiMailLine className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-foreground-icon-tertiary" aria-hidden />
              <input
                id={`${formId}-email`}
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="john@example.com"
                className={cx(inputClass, 'pl-9')}
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-phone`} className={labelClass}>
              Phone
            </label>
            <div className="flex gap-1">
              <select
                aria-label="Country code"
                value={PRESET_COUNTRY_CODES.has(formData.country_code) ? formData.country_code : '__custom'}
                onChange={(e) => setFormData((prev) => ({ ...prev, country_code: e.target.value === '__custom' ? '' : e.target.value }))}
                className={cx(FIELD, 'h-10 min-w-[7rem]')}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              {!PRESET_COUNTRY_CODES.has(formData.country_code) && (
                <input
                  type="text"
                  aria-label="Country code"
                  value={formData.country_code}
                  onChange={(e) => setFormData((prev) => ({ ...prev, country_code: normalizeCountryCode(e.target.value) }))}
                  placeholder="+Code"
                  inputMode="numeric"
                  className={cx(FIELD, 'h-10 w-24')}
                />
              )}
              <input
                id={`${formId}-phone`}
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value.replace(/\D/g, '') }))}
                placeholder="9876543210"
                className={cx(FIELD, 'h-10 flex-1')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-child`} className={labelClass}>
                Child Name <span className="text-text-tertiary">(optional)</span>
              </label>
              <input
                id={`${formId}-child`}
                type="text"
                name="child_name"
                value={formData.child_name}
                onChange={handleChange}
                placeholder="Child's name"
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-age`} className={labelClass}>
                Child Age <span className="text-text-tertiary">(optional)</span>
              </label>
              <input
                id={`${formId}-age`}
                type="number"
                name="child_age"
                value={formData.child_age}
                onChange={handleChange}
                min={1}
                max={18}
                placeholder="1–18"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-password`} className={labelClass}>
              <RiLockLine className="mr-1 inline size-3.5" aria-hidden />
              {mode === 'add' ? <>Password <span className="text-text-destructive">*</span></> : 'New Password (leave blank to keep current)'}
            </label>
            <div className="relative">
              <input
                id={`${formId}-password`}
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                required={mode === 'add'}
                minLength={6}
                placeholder={mode === 'add' ? 'Minimum 6 characters' : 'Optional'}
                className={cx(inputClass, 'pr-10')}
              />
              <Button
                variant="ghost"
                size="xs"
                iconOnly
                leadingIcon={showPassword ? RiEyeOffLine : RiEyeLine}
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2"
              />
            </div>
            <p className="mt-1 text-caption-1-regular text-text-secondary">{mode === 'add' ? 'Minimum 6 characters' : 'Minimum 6 characters (optional)'}</p>
          </div>

          <label className="flex items-center gap-2 pt-1 text-body-medium text-text-primary">
            <input
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              className="size-4 accent-accent-700"
            />
            Active account
          </label>
        </form>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="submit" form={formId} disabled={loading}>
          {loading ? 'Saving...' : mode === 'add' ? 'Add User' : 'Save Changes'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
