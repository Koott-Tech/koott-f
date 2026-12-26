import { Suspense } from 'react';
import PriceSuggestionsPage from '@/components/admin/priceSuggestions/PriceSuggestionsPage';

// /admin/price-suggestions (story 5.3): Admin and the superadmin approve or refuse the
// prices HR suggests. It reads the URL, hence Suspense.
export const metadata = { title: 'Price suggestions' };

export default function AdminPriceSuggestionsPage() {
  return (
    <Suspense fallback={null}>
      <PriceSuggestionsPage canDecide />
    </Suspense>
  );
}
