// Story 1.1: visitors can pinch-zoom every page (WCAG 1.4.4), so the root
// viewport sets no maximum-scale and no user-scalable=no.
import fs from 'node:fs';
import path from 'node:path';

test('the root viewport does not lock zoom', () => {
  const layout = fs.readFileSync(path.resolve(__dirname, '../../app/layout.js'), 'utf8');
  const block = layout.match(/export const viewport = \{([^}]*)\}/)[1];
  expect(block).not.toMatch(/maximumScale|userScalable/);
  expect(layout).not.toMatch(/maximum-scale|user-scalable/);
});

// D4.1 (B1): Android Chrome shrinks the page for the keyboard, so bottom bars ride above it.
test('the root viewport asks for interactive-widget=resizes-content', () => {
  const layout = fs.readFileSync(path.resolve(__dirname, '../../app/layout.js'), 'utf8');
  const block = layout.match(/export const viewport = \{([^}]*)\}/)[1];
  expect(block).toMatch(/interactiveWidget: 'resizes-content'/);
});
