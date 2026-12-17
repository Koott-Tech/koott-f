/**
 * Shared looks for the receipts page's forms (story 16.2): BoardUI kit fields,
 * labels and cards (components/admin/kit/pageUi).
 */
import { CARD, FIELD, LABEL } from '@/components/admin/kit/pageUi';

/** A full-width text, number, date or select field. */
export const INPUT = `${FIELD} w-full`;

/** A field's label, above it. */
export const LABEL_CLASS = `${LABEL} mb-1 block`;

/** A form card. */
export const CARD_P = `${CARD} p-4`;

/** A card's title row (icon + words). */
export const CARD_TITLE = 'mb-4 flex items-center gap-2 text-body-semibold text-text-primary';

/** The calculated-summary card. */
export const SUMMARY = `${CARD} bg-background-secondary-default p-4`;
