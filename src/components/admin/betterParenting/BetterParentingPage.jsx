'use client';

import HeroPagesList from '../cms/HeroPagesList';
import { BETTER_PARENTING } from './betterParentingData';

/**
 * BetterParentingPage: /superadmin/better-parenting and
 * /admin/better-parenting (admin redesign S7.3; was the old
 * app/admin/better-parenting/page.js). Table, filter panel, the drawer
 * (?parentingPage=<id>), typed-confirm delete; New and Edit go to the
 * builder under /admin. PARITY.md maps the old page. Must sit inside
 * <Suspense>.
 */
export default function BetterParentingPage() {
  return <HeroPagesList kind={BETTER_PARENTING} />;
}
