/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { ArticleBody } from '../ArticleBody';
import { PageHead } from '../PageHead';
import { LegalLayout } from '@/components/templates/LegalLayout';
import { PRIVACY_POLICY } from '@/data/legal/privacyPolicy';
import { REFUND_POLICY } from '@/data/legal/refundPolicy';
import { TERMS_AND_CONDITIONS } from '@/data/legal/termsAndConditions';
import { THERAPY_AGREEMENT } from '@/data/legal/therapyAgreement';
import { SUPPORT_EMAIL, SUPPORT_PHONE_INTL } from '@/lib/contact';

// Story 6.1: the content-page parts, props only.
describe('PageHead', () => {
  test('one h1 with the title; the overline and the line only when given', () => {
    const { container, rerender } = render(<PageHead title="Privacy Policy" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument();
    expect(container.querySelectorAll('p')).toHaveLength(0);
    rerender(<PageHead overline="Help" title="Frequently Asked Questions" lead="Answers." titleId="t" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('id', 't');
    expect(screen.getByText('Help')).toBeInTheDocument();
    expect(screen.getByText('Answers.')).toBeInTheDocument();
  });
});

describe('ArticleBody', () => {
  test('h2, h3, paragraphs and lists, in order; text only, unknown blocks left out', () => {
    const { container } = render(
      <ArticleBody blocks={[
        { type: 'h2', text: 'One' }, { type: 'p', text: '<b>raw</b>' }, { type: 'h3', text: 'Two' },
        { type: 'ul', items: ['a', 'b'] }, { type: 'script', text: 'x' }, null,
      ]} />,
    );
    expect([...container.firstChild.children].map((el) => el.tagName)).toEqual(['H2', 'P', 'H3', 'UL']);
    expect(container.querySelector('p').textContent).toBe('<b>raw</b>');
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });
});

describe('LegalLayout and the legal words', () => {
  test.each([
    ['privacy', PRIVACY_POLICY, 'Privacy Policy', 34],
    ['terms', TERMS_AND_CONDITIONS, 'Terms and Conditions of Service', 23],
    ['refunds', REFUND_POLICY, 'Cancellation, Refund & Rescheduling Policy', 12],
    ['agreement', THERAPY_AGREEMENT, 'Therapy Agreement', 26],
  ])('%s: one h1, live\'s, then every block', (_, page, h1, blocks) => {
    const { container } = render(<LegalLayout page={page} />);
    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([h1]);
    expect(page.blocks).toHaveLength(blocks);
    expect(container.firstChild).toHaveAttribute('data-k-skin', 'dec12');
  });

  test('the refund page\'s sections are h2s under the h1 (they were h3s)', () => {
    render(<LegalLayout page={REFUND_POLICY} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      '1. Refunds and Rescheduling',
      'If you have already used part of a package',
      'How your refund is processed',
      'What if you missed the cancellation or rescheduling deadline?',
    ]);
  });

  test('the terms\' complaints line takes the contact from lib/contact', () => {
    const items = TERMS_AND_CONDITIONS.blocks.filter((b) => b.type === 'ul').flatMap((b) => b.items);
    expect(items).toContain(`Complaints: Users may contact support at ${SUPPORT_EMAIL} or call ${SUPPORT_PHONE_INTL}.`);
  });
});
