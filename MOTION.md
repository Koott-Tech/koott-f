# Koott motion system

One set of curves, durations and building blocks for every interaction in the app,
so motion feels the same everywhere. Based on Emil Kowalski's design-engineering
rules (`.claude/skills/review-animations/STANDARDS.md` in the repo root).

- **CSS** tokens and primitives: [`src/app/motion.css`](src/app/motion.css), loaded once in `app/layout.js`.
- **JS** (framer-motion, WAAPI, inline styles): [`src/lib/motion.js`](src/lib/motion.js).
- Values in the two files must match. Change both together.

## 1. Should it animate at all?

| How often the user sees it | Decision |
| --- | --- |
| Keyboard shortcuts, typing, anything 100+ times a day | **No animation** |
| Tens of times a day (hovering list rows, tabs, nav links) | Colour change only, or nothing |
| Occasional (modal, sheet, dropdown, toast, step change) | Standard primitive below |
| Rare (booking confirmed, first visit, onboarding) | May add a small moment of delight |

Every animation needs a reason: it shows where something came from, it confirms an
action, it shows a state change, or it smooths a jump. "Looks nice" isn't a reason
for something people see all day.

## 2. Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--km-ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Default. Anything entering, exiting or pressed |
| `--km-ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | Something already on screen moving to a new place |
| `--km-ease-drawer` | `cubic-bezier(0.32, 0.72, 0, 1)` | Sheets and drawers |
| `--km-ease-hover` | `ease` | Colour, border and shadow changes |
| `--km-dur-press` | 160ms | `:active` feedback; the release back to rest |
| `--km-dur-press-in` | 100ms | The press going in (D11.14), quicker than the release |
| `--km-dur-hover` | 150ms | Hover colour / lift |
| `--km-dur-tooltip` | 150ms | Tooltips |
| `--km-dur-popover` | 180ms | Dropdowns, selects, menus |
| `--km-dur-swap` | 200ms | Content replaced in place |
| `--km-dur-enter` | 240ms | Content arriving |
| `--km-dur-modal` | 240ms | Dialogs |
| `--km-dur-sheet` | 400ms | Bottom sheets, side drawers |
| `--km-dur-sheet-quick` | 260ms | Booking's sheets (`ms.sheetQuick`; the flow's root sets `--km-dur-sheet` to it) |
| `--km-dur-step` | 280ms | Booking: a step sliding in for another, and the step ring (`ms.step`) |
| `--km-dur-toast` | 400ms | Toasts (plain `ease`) |
| `--km-dur-exit` | 150ms | Every exit. Leaving is quicker than arriving |
| `--km-dur-page` | 220ms | Route change: the new page's fade in (after the old page's 150 ms `--km-dur-exit` fade out) |
| `--km-dur-nav-wait` | 120ms | Route change: how long a move may take before the top bar shows (D11.14) |
| `--km-dur-nav-crawl` | 2400ms | Route change: the top bar's crawl while the next page loads (D11.14) |
| `--km-dur-open` | 440ms | A therapist's profile sliding in over the list (`open`) |
| `--km-page-shift` | 12px | Route change: the slide between listing, profile and booking (`pageShift`) |
| `--km-stagger` | 45ms | Step between items in a group |
| `--km-dur-ring-turn` | 8000ms | Profile ring: one turn per 8 s (`.km-loop-ring`) |
| `--km-marquee-speed` | 30 (px per second, unitless; Figma 361 px / 12 s, story 3.15) | Card concern marquee (`.km-loop-marquee`; TherapistCard's drift reads `marqueeSpeed`) |
| `--km-dur-sheen` | 4000ms | Book-button sheen: one sweep per period (`.km-loop-sheen`; Figma 3 sweeps / 12 s, story 3.15; TherapistCard's Book now) |
| `--km-ease-curtain` | `cubic-bezier(0.76, 0, 0.18, 1)` | The splash curtain lift; reuse it for the Booked → Session details lift |
| `--km-dur-curtain` | 1100ms | The splash curtain's lift |
| `--km-dur-hero-line` | 600ms | Home hero: the turning line's crossfade (`ms.heroLine`) |
| `--km-dur-pulse` | 1400ms | Skeletons: the one opacity pulse (`.km-skeleton`, `.km-pulse`; `ms.pulse`) |

JS names (`src/lib/motion.js`): `ms.ringTurn`, `marqueeSpeed`, `ms.sheen`,
`ease.curtain` / `easeCss.curtain`, `ms.curtain`. `src/lib/__tests__/motionTokens.test.js`
fails if any `--km-*` token and its JS twin disagree.

**Never `ease-in`** on UI: it starts slowly, at the exact moment the user is looking.
Tailwind's own `ease-out`/`ease-in-out` are weak curves. In Tailwind, write
`ease-(--km-ease-out) duration-(--km-dur-popover)`.

## 3. Which primitive for which interaction

| Interaction | CSS class | framer-motion |
| --- | --- | --- |
| Any link, button, tab (site-wide, D11.14) | nothing: motion.css's "Press feedback everywhere" rule scales it to .97 on press; text links in running text dim instead. Zero specificity, so a component's own press, transform or transition wins | n/a |
| Button / pressable card | `km-press` | `whileTap={{ scale: 0.97 }}` |
| Card that lifts on hover | `km-lift` | n/a |
| Link underline on hover | `km-underline` inside a `group` | n/a |
| Dialog backdrop | `km-scrim` | `presets.scrim` |
| Centred dialog | `km-modal` | `presets.modal` |
| Dropdown / select / menu / popover | `km-popover` (+ `--km-origin`) | `presets.popover` |
| Tooltip | `km-tooltip` | `presets.popover` |
| Bottom sheet (mobile dialog) | `km-sheet` | `presets.sheet` |
| Sheet on phones, centred modal from 640px | `km-sheet-modal` | n/a |
| Panel that mounts open at an edge (detail drawer, mobile menu) | `km-slide-right` / `km-slide-left` | n/a |
| Side drawer that stays mounted and toggles (admin sidebar) | `km-drawer` + `km-drawer-scrim`, toggle `data-open` | n/a |
| Toast / banner | `km-toast` | n/a |
| Content that arrives (data loaded, result shown) | `km-rise` | `presets.rise` |
| Content replaced in place (tab, step, price) | `km-swap` + changing `key` | `presets.fade` |
| A flow's step replaced by the next or the one before (Booking) | `km-step` + changing `key`, `data-step-dir` on a parent | n/a |
| A group arriving (cards, list) | `km-stagger` on the parent | `list` + `listItem` |
| Accordion / expandable | `km-collapse` + `data-open` | n/a |
| Chevron that turns | `km-turn` | n/a |
| Spinner | `km-spin` | n/a |
| Skeleton | `km-skeleton` (fill + pulse), or `km-pulse` on a placeholder with its own fill | n/a |
| Rotating ring (profile avatar) | `km-loop-ring` on the gradient layer | n/a |
| Marquee row (two identical sets in a track) | `km-loop-marquee` + `--km-marquee-distance` | n/a |
| Sheen across a button | `km-loop-sheen` on the band + `--km-sheen-distance` | n/a |
| Route change | `app/template.js`: React `<ViewTransition>` (class `k-page`) + the `::view-transition` rules in `motion.css`; the direction from `lib/pageTransition`. Fixed bars hold still with their own `view-transition-name` | n/a |
| A therapist's profile from a card | `lib/profileOpening` + `features/profile/ProfileOpening` (root layout): a sheet with what the card knows slides in over `--km-dur-open` (440 ms, drawer curve) once it is painted, the page changes under it as it comes to rest, then the sheet fades (160 ms). No view transition: `app/template.js` stands aside | n/a |
| A picture that downloads | `primitives/RevealImg`: fades in once loaded; a cached one is simply there | n/a |
| A click that leaves the page | `NavPendingHint` (root layout) sets `data-k-nav-pending` on `<html>`; `.km-nav-hint` draws a 2 px top bar after `--km-dur-nav-wait` | n/a |
| Rare success moment | n/a | `presets.pop` |
| Drag, swipe, gestures | n/a | `spring.gentle` |

### Exits

The CSS primitives play their exit when `data-closing` is set. Keep the element
mounted until the exit finishes with the hook:

```jsx
import { useMotionPresence } from '@/lib/motion';

const { mounted, closing } = useMotionPresence(open);
if (!mounted) return null;
return (
  <div className="km-scrim fixed inset-0 bg-black/40" data-closing={closing || undefined} onClick={onClose}>
    <div className="km-modal …" data-closing={closing || undefined} onClick={(e) => e.stopPropagation()}>
      …
    </div>
  </div>
);
```

With framer-motion, wrap in `<AnimatePresence>` and spread a preset:
`<motion.div {...presets.modal} />`.

## 4. Rules that apply everywhere

1. **Name the properties.** `transition-all` / `transition: all` is banned. Use
   Tailwind's `transition` (colours, opacity, shadow, transform) or `transition-colors`.
2. **Transform and opacity only.** Don't animate `width`, `height`, `margin`,
   `padding`, `top` or `left`. Underlines use `scaleX`, progress bars use `scaleX`,
   accordions use `km-collapse`.
3. **Nothing from nothing.** Start at `scale(0.95–0.97)` plus `opacity: 0`, never `scale(0)`.
4. **Popovers grow from their trigger.** Modals stay centred.
5. **Things fired in quick succession use transitions** (or springs), so they
   retarget instead of restarting. Keyframes are for mount-only entrances.
6. **Hover motion is gated** with `@media (hover: hover) and (pointer: fine)`.
   Tailwind 4's `hover:` already does this. Hand-written `:hover` rules must wrap it.
7. **Reduced motion keeps the fades and drops the movement.** The primitives do this
   for you. In framer-motion use `useReducedMotion()` with `calm(preset)`.
8. **Infinite loops** (marquees, pulses, wiggles) stop under reduced motion.
   The 12 Dec loops (ring, marquee, sheen) are built only on the `km-loop-*`
   classes, which read only their loop token. One rule at the end of
   `motion.css` (`@media (prefers-reduced-motion: reduce)`, "Loops") stills all
   of them: a still ring, a still row, no sheen. A new loop joins that rule;
   it never writes its own reduced-motion switch or its own timing.
9. **No animation on keyboard-triggered actions.**

## 5. Checking motion

- Slow it down: DevTools → Animations panel at 10–25%. Check it grows from the
  right place and nothing jumps at the end.
- Run Emil's `/review-animations` skill on a diff before merging motion changes.
