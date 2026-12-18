import PlansPage from '@/components/admin/plans/PlansPage';

// /admin/plans (story 8.1): the plans the Pricing page sells, as koott-b data.
// Admins and superadmins only (src/proxy.js and koott-b's requireAdmin; a
// plan's price is money). The page lives in src/components/admin/plans/:
// PlansPage (the list, move up / down, retire, restore) and PlanForm (new and
// edit, a price change asks first). It wraps itself in its own BoardRoot.
export const metadata = { title: 'Plans' };

export default function AdminPlansPage() {
  return <PlansPage />;
}
