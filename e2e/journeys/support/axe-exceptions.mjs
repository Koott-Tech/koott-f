// The logged accessibility exceptions (DESIGN.md › Colors, EXPERIENCE.md ›
// Accessibility floor). An axe finding that matches one is listed in the report
// as that exception, not as a new problem, and never fails a journey.
//
// Each matches on the axe rule plus the colours (or selector) the exception is
// about, so a new contrast miss elsewhere does not hide behind it. Colours are
// lower-case hex as axe reports them in a color-contrast node's data.
//
// Adding or removing an exception is a design decision: change DESIGN.md first.

/** The primary action gradient's stops, at rest and on hover ({gradients.action}). */
const ACTION_GREENS = ['#5dc189', '#39ac71', '#74d69c'];
const WHITE = '#ffffff';
const TEXT_DISABLED = '#9ca49f';
const TEXT_TERTIARY = '#6b746f';
const SURFACE_QUIET = '#f5f7f6';
const BORDER_BRAND = '#39ac71';

const contrastOf = (node) => {
  const d = (node.any || []).concat(node.all || [], node.none || []).find((c) => c.data && c.data.fgColor)?.data;
  return d ? { fg: String(d.fgColor).toLowerCase(), bg: String(d.bgColor).toLowerCase(), ratio: d.contrastRatio } : null;
};

export const EXCEPTIONS = [
  {
    id: 'CX-1',
    title: 'Primary button label: white on the action gradient (2.2–2.9:1)',
    // The label of a button or link only: other white text on the same green
    // (a hero, a help card) is not this exception.
    // axe usually cannot measure text on a gradient and leaves it "unmeasured"
    // (reason bgGradient); white button text there is this exception too.
    matches: (rule, node, { inControl, reason, fg, gradient = [] } = {}) => {
      if (!inControl) return false;
      if (rule === 'color-contrast:unmeasured') {
        return reason === 'bgGradient' && fg === WHITE && gradient.some((c) => ACTION_GREENS.includes(c));
      }
      if (rule !== 'color-contrast') return false;
      const c = contrastOf(node);
      return Boolean(c && c.fg === WHITE && ACTION_GREENS.includes(c.bg));
    },
  },
  {
    id: 'CX-2',
    title: 'Selected ring on reference pages: border-brand at 2.87:1',
    // A state indicator's contrast (WCAG 1.4.11) has no axe rule, so axe does not
    // report the ring itself. Text drawn in the ring's green would be a different
    // miss; this matches only a non-text finding on that colour, should a future
    // axe rule report one.
    matches: (rule, node) => {
      if (rule.startsWith('color-contrast')) return false;
      return JSON.stringify(node.any || []).toLowerCase().includes(BORDER_BRAND);
    },
  },
  {
    id: 'CX-3',
    title: 'Contrast misses Figma draws: timezone chip (white on text-disabled) and text-tertiary on surface-quiet',
    matches: (rule, node) => {
      if (rule !== 'color-contrast') return false;
      const c = contrastOf(node);
      if (!c) return false;
      return (c.fg === WHITE && c.bg === TEXT_DISABLED) || (c.fg === TEXT_TERTIARY && c.bg === SURFACE_QUIET);
    },
  },
];

/**
 * The exception an axe node falls under, or null. `where.inControl`: the node is
 * inside a button or link (worked out in the page by axe.mjs).
 */
export function exceptionFor(rule, node, where = {}) {
  const hit = EXCEPTIONS.find((x) => x.matches(rule, node, where));
  return hit ? hit.id : null;
}

export { contrastOf };
