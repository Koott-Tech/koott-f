/** @jest-environment node */
// Story 1.2, criteria 7 and 8: the cancellation and refund rule comes only from
// lib/policy, the support contact only from lib/contact. A search of src/ finds
// no other copy of either policy sentence, no "48 hours", and no other support
// number; the three phone numbers in structured data stay as they are
// (epic Decision 2026-12-09).
import fs from 'node:fs';
import path from 'node:path';
import {
  BY_HAND_CANCEL_LINE, CANCELLATION_RULE, CANCEL_REFUND_LINE, CANCEL_WINDOW_HOURS, PACK_CANCEL_LINE, PACK_REFUND_RULE, PLAN_CANCEL_LINE, PLAN_SESSION_RULE, REFUND_RULE, RESCHEDULE_LINE, packValidityLine,
} from '@/lib/policy';
import {
  OPERATIONS_WHATSAPP, SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_DIGITS, SUPPORT_PHONE_INTL, SUPPORT_TEL, SUPPORT_WHATSAPP,
  operationsWhatsappUrl, whatsappUrl,
} from '@/lib/contact';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { PRICING_DEFAULTS } from '@/data/pricingPlans';

const SRC = path.resolve(__dirname, '../..');
const rel = (p) => path.relative(SRC, p).split(path.sep).join('/');

function sourceFiles(dir = SRC, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      sourceFiles(p, out);
    } else if (/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      out.push(p);
    }
  }
  return out;
}

const FILES = sourceFiles().map((p) => ({ file: rel(p), text: fs.readFileSync(p, 'utf8') }));

/** Indian phone numbers as written in copy: +91 / 0 prefix optional, spaces or dashes; 1800 lines too. */
const PHONE_RE = /(?<![\w/.%=-])(?:\+?91[ -]?|0)?(?:[6-9]\d{4}[ -]?\d{5}|[6-9]\d{3}[ -]\d{3}[ -]\d{3}|[6-9]\d{2}[ -]\d{3}[ -]\d{4}|1800[ -]?\d{3}[ -]?\d{4})(?![\w])/g;

/** Numbers that are not Koott's support line, each with where it may appear and why. */
const NOT_SUPPORT = {
  // Structured data: Koott's public phone is not decided; left as they are (Decision 2026-12-09).
  '+91 95390 07766': ['app/layout.js'],
  '+91-95671-61611': ['lib/seo.js'],
  '+918606040400': ['lib/seo.js'],
  // National helplines on the crisis screens (Tele-MANAS, KIRAN).
  '1800-599-0019': ['data/screeners.js'],
  '1800 891 4416': ['lib/contact.ts'], // Tele MANAS, under My sessions' empty state (H98)
  // Input placeholders, demo records and a format example in a comment.
  '+91 98765 43210': ['components/admin/events/eventsData.js'],
  '98765 43210': ['components/features/login/PhoneOtpFlow.jsx', 'components/primitives/PhoneField/PhoneField.jsx'],
  '9876543210': ['app/kit/FormsKit.jsx', 'components/finance/UserModal.jsx', 'components/admin/bookings/forms/ManualBookingForm.jsx', 'components/admin/clients/ClientForm.jsx'],
  '+919876543210': ['components/admin/clients/ClientForm.jsx'],
};

describe('lib/policy', () => {
  test('the two sentences, word for word (EX-7)', () => {
    expect(CANCELLATION_RULE).toBe('Free cancellation up to 24 hours before.');
    expect(REFUND_RULE).toBe('If money left your account, it comes back in 5–7 working days.');
    expect(CANCEL_WINDOW_HOURS).toBe(24);
  });

  test("Booking's Good to know: Figma's words, the hours from CANCEL_WINDOW_HOURS (story 3.3, B3)", () => {
    expect(RESCHEDULE_LINE).toBe('Reschedule free up to 24 hours before your session.');
    expect(CANCEL_REFUND_LINE).toBe('Cancel up to 24 hours before for a full refund.');
    expect(packValidityLine(90)).toBe('Unused sessions in your pack stay valid for 90 days.');
    const copies = FILES.filter(({ file, text }) => file !== 'lib/policy.ts'
      && (/Reschedule free up to \d+ hours/.test(text) || /hours before for a full refund/.test(text)));
    expect(copies.map((f) => f.file)).toEqual([]);
  });

  test('one session of a pack: refunded once verified, no day named, and not that staff decide on it (story 5.8)', () => {
    expect(PACK_REFUND_RULE).toBe('Once your cancellation is verified, your refund is made automatically.');
    expect(PACK_CANCEL_LINE).toBe('Free cancellation up to 24 hours before your session. Once your cancellation is verified, your refund is made automatically.');
    expect(BY_HAND_CANCEL_LINE).toBe("Free cancellation up to 24 hours before your session. Once your cancellation is verified, we'll refund you.");
    expect(PLAN_CANCEL_LINE).toBe('Cancel a session up to 24 hours before.');
    expect(PLAN_SESSION_RULE).toBe('it goes back to your plan.');
    expect(FILES.filter(({ text }) => /team decides/i.test(text)).map((f) => f.file)).toEqual([]);
  });

  test('no other copy of either sentence in src/, and no "48 hours"', () => {
    const copies = FILES.filter(({ file, text }) => file !== 'lib/policy.ts'
      && (text.includes('Free cancellation up to 24 hours before') || text.includes('it comes back in 5–7 working days')));
    expect(copies.map((f) => f.file)).toEqual([]);
    expect(FILES.filter(({ text }) => /48 hours/i.test(text)).map((f) => f.file)).toEqual([]);
  });

  test('the pricing fine print takes its rule from lib/policy', () => {
    expect(PRICING_DEFAULTS.fine).toContain(CANCELLATION_RULE);
    expect(PRICING_DEFAULTS.fine).toContain(REFUND_RULE);
  });

  test('the pricing data, the cancel sheet and the Home FAQ import lib/policy', () => {
    // The cancel sheet moved from ClientDashboard to the change sheet (story 5.2);
    // Home's FAQ words moved into homeContent.js (D2.4).
    for (const file of ['data/pricingPlans.js', 'components/features/account/change/ChangeSteps.jsx', 'components/features/home/homeContent.js']) {
      expect(FILES.find((f) => f.file === file).text).toMatch(/from '@\/lib\/policy'/);
    }
  });

  // Story 1.5 (Decision 2026-12-11): Home's FAQ "Can I reschedule or cancel?"
  // says the rule in lib/policy's words, between its own first and last sentence.
  test("Home's FAQ answer uses both policy sentences", () => {
    const home = FILES.find((f) => f.file === 'components/features/home/homeContent.js').text;
    expect(home).toMatch(/import \{[^}]*\bCANCELLATION_RULE\b[^}]*\bREFUND_RULE\b[^}]*\} from '@\/lib\/policy'/);
    expect(home).toContain('RESCHEDULE_ANSWER = `Yes. Move or cancel a session from your account. ${CANCELLATION_RULE} ${REFUND_RULE} Closer to the time, our care team settles it with you.`');
  });
});

describe('lib/contact', () => {
  test('86060 40400 and care@koott.in (UX-16)', () => {
    expect(SUPPORT_PHONE).toBe('86060 40400');
    expect(SUPPORT_PHONE_INTL).toBe('+91 86060 40400');
    expect(SUPPORT_PHONE_DIGITS).toBe('918606040400');
    expect(SUPPORT_TEL).toBe('tel:+918606040400');
    expect(SUPPORT_WHATSAPP).toBe('918606040400');
    expect(SUPPORT_EMAIL).toBe('care@koott.in');
    expect(whatsappUrl()).toBe('https://wa.me/918606040400');
    expect(whatsappUrl('Hi Koott')).toBe('https://wa.me/918606040400?text=Hi%20Koott');
  });

  // Story 5.2: the late step's "Talk to Operations on WhatsApp" (was ClientDashboard's own).
  test('Operations\' WhatsApp: NEXT_PUBLIC_OPERATIONS_WHATSAPP, else the support number', () => {
    expect(process.env.NEXT_PUBLIC_OPERATIONS_WHATSAPP || '').toBe('');
    expect(OPERATIONS_WHATSAPP).toBe(SUPPORT_WHATSAPP);
    expect(operationsWhatsappUrl("Hi Koott, I'd like")).toBe("https://wa.me/918606040400?text=Hi%20Koott%2C%20I'd%20like");
    jest.isolateModules(() => {
      process.env.NEXT_PUBLIC_OPERATIONS_WHATSAPP = '+91 90000 00000';
      expect(require('../contact').operationsWhatsappUrl('x')).toBe('https://wa.me/919000000000?text=x');
      delete process.env.NEXT_PUBLIC_OPERATIONS_WHATSAPP;
    });
  });

  test('the footer shows the support contact', () => {
    expect(DEFAULT_FOOTER.brand).toMatchObject({ email: SUPPORT_EMAIL, phone: SUPPORT_PHONE_INTL, whatsapp: whatsappUrl() });
  });

  test('no other support number in src/ (structured data, helplines and placeholders aside)', () => {
    const found = [];
    for (const { file, text } of FILES) {
      if (file === 'lib/contact.ts') continue;
      for (const [number] of text.matchAll(PHONE_RE)) {
        if (!(NOT_SUPPORT[number] || []).includes(file)) found.push(`${file}: ${number}`);
      }
    }
    expect(found).toEqual([]);
  });

  test('no WhatsApp link to another number', () => {
    const found = FILES.flatMap(({ file, text }) => [...text.matchAll(/wa\.me\/(\d+)/g)]
      .filter(([, n]) => n !== SUPPORT_WHATSAPP).map(([m]) => `${file}: ${m}`));
    expect(found).toEqual([]);
  });

  test('the three structured-data numbers are unchanged', () => {
    const text = (file) => FILES.find((f) => f.file === file).text;
    expect(text('app/layout.js')).toContain('"+91 95390 07766"');
    expect(text('lib/seo.js')).toContain("'+91-95671-61611'");
    expect(text('lib/seo.js')).toContain("'+918606040400'");
  });
});
