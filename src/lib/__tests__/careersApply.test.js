/**
 * Story 6.3 requirement 3: the role's apply body is today's, key for key; the
 * general application is koott-b 6.4's shape; the field checks; the job
 * description's blocks.
 */
import { EMPTY_APPLICATION, applyErrors, applyFailure, generalApplyBody, jobApplyBody } from '@/lib/careers/apply';
import { jobBlocks } from '@/lib/careers/description';
import { APPLY_COPY } from '@/data/careersPage';

const filled = { name: 'Test Applicant', email: 'test@example.com', phone: '', resume_url: 'https://drive.example/cv', linkedin_url: '', cover_note: ' Hello ' };

describe('the apply bodies', () => {
  it("a role's body keeps today's six keys, in order, as typed", () => {
    const body = jobApplyBody(filled);
    expect(Object.keys(body)).toEqual(['name', 'email', 'phone', 'resume_url', 'linkedin_url', 'cover_note']);
    expect(body).toEqual(filled);
  });

  it('the general application sends name and email, and the optional fields only when filled', () => {
    expect(generalApplyBody(filled)).toEqual({ name: 'Test Applicant', email: 'test@example.com', resume_url: 'https://drive.example/cv', cover_note: 'Hello' });
    expect(generalApplyBody({ ...EMPTY_APPLICATION, name: 'A', email: 'a@b.co' })).toEqual({ name: 'A', email: 'a@b.co' });
  });
});

describe('the field checks', () => {
  it('needs a name and a valid email', () => {
    expect(applyErrors(EMPTY_APPLICATION)).toEqual({ name: APPLY_COPY.nameError, email: APPLY_COPY.emailError });
    expect(applyErrors(filled)).toEqual({});
  });

  it('a link, when given, must be a full one', () => {
    expect(applyErrors({ ...filled, resume_url: 'my cv', linkedin_url: 'linkedin.com/in/x' })).toEqual({ resume_url: APPLY_COPY.linkError, linkedin_url: APPLY_COPY.linkError });
  });

  it('the few lines are at most 4,000 characters: longer ones are said at the box, not sent', () => {
    expect(applyErrors({ ...filled, cover_note: 'a'.repeat(4000) })).toEqual({});
    expect(applyErrors({ ...filled, cover_note: 'a'.repeat(4001) })).toEqual({ cover_note: APPLY_COPY.noteError });
  });

  it("a refusal shows koott-b's line, else today's", () => {
    expect(applyFailure({ message: 'Your name and a valid email are needed.' })).toBe('Your name and a valid email are needed.');
    expect(applyFailure(null)).toBe(APPLY_COPY.failed);
  });
});

describe('jobBlocks', () => {
  it('reads headings, numbered and bulleted lists and paragraphs', () => {
    const text = '## About the Role\nWe help.\n\nResponsibilities:\n1. One\n2. Two\n- A\n- B\n\nThanks.';
    expect(jobBlocks(text)).toEqual([
      { type: 'h2', text: 'About the Role' },
      { type: 'p', text: 'We help.' },
      { type: 'p', text: 'Responsibilities:' },
      { type: 'ol', items: ['One', 'Two'] },
      { type: 'ul', items: ['A', 'B'] },
      { type: 'p', text: 'Thanks.' },
    ]);
    expect(jobBlocks(null)).toEqual([]);
  });
});
