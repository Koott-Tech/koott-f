import { Suspense } from 'react';
import PriceSuggestionsPage from '@/components/admin/priceSuggestions/PriceSuggestionsPage';

// /hr/price-suggestions (story 5.3): the same list as /admin/price-suggestions, without
// the buttons; HR sees what became of its suggestions.
export const metadata = { title: 'Price suggestions' };

export default function HrPriceSuggestionsPage() {
  return (
    <Suspense fallback={null}>
      <PriceSuggestionsPage />
    </Suspense>
  );
}
