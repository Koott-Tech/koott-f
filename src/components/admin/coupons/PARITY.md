# Coupons: what the old page had, and where it is now

Admin redesign Phase 5. The old page was inline in
`src/app/admin/coupons/page.js` (a create / edit form on top, a table
below). The route now renders `CouponsPage` from this folder; the old code
was replaced, not kept (nothing else used it).

**Data:** `GET /api/coupons/admin` (every coupon, newest first, with
`used_count` from `coupon_redemptions`). Not paged; one request, kept 30 s
(`useCachedLoad`); Refresh asks again. No polling. Admins only
(`requireAdmin`), as before. Calls go through `staffFetch` (no retries).

| Old page | Now |
|---|---|
| "Create a coupon" form at the top | **New coupon** button (header, and the empty state) opens a form drawer |
| Code (upper-cased as typed), description | Same fields, same hints; the code is upper-cased as typed |
| Discount type, percentage / amount off | Same; the label follows the type |
| Maximum discount (percentage only) | Same, shown only for a percentage |
| Minimum order | Same |
| Expires: "In days" or "On date" (`datetime-local`) | Expires: In a number of days / On a date (date + time, IST) / **Never** (new: the server always allowed no expiry) |
| Total uses, uses per client | Same |
| Active checkbox | Same |
| Preview "On a ₹1,000 booking…" | Same, live in the form |
| Save / Create, Cancel (edit) | Form drawer Save / Create coupon, Cancel; unsaved changes ask first |
| Errors in a banner | Field errors next to their fields (same rules as the server's `buildRow`); server errors (code clash) above the form |
| Table: code + description, discount + caps, expiry (red when expired), used / cap + per client, status badge | `AdminTable` with the same five columns; status chip Active / Expired / Limit reached / Inactive |
| Edit (link) | Row **Edit** button, ⋮ Edit, drawer **Edit** |
| Activate / Deactivate (link) | ⋮ and the drawer; runs at once with **Undo** for 15 s (`useUndoable`: the inverse is the same `PATCH …/toggle`) |
| Delete (`window.confirm`) | ⋮ and the drawer ⋮ **Delete…**: typed confirm (type the code). Offered only for unused coupons; the server refuses a used one (409) and the drawer says "Deactivate it instead" |
| "All coupons (N)" | The table footer count |
| — | **Filters** (new): status (checkboxes), discount type, search (code or description), in the URL; saved views (`page=coupons`) |
| — | **Drawer** (new): `?coupon=<id>`, `?open=<id>` maps to it. Details and the newest 200 uses (`GET /coupons/admin/:id/redemptions`, loaded only for a used coupon, kept 30 s) |
| — | **CSV** (new): `exportUrl` `/coupons/admin` (every coupon; the endpoint takes no filters, so the browser filters don't apply to it) |

**Changed on purpose:**
- The old edit form put the expiry into `datetime-local` from
  `toISOString()` (UTC shown as local time). The date and time are now IST
  both ways.
- An existing coupon with no expiry opens with "Never", not an empty date.
