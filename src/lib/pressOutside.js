/**
 * Is a press outside a sheet, dialog or drawer meant to close it?
 *
 * react-aria asks its list of open layers. A list or window opened from the sheet leaves
 * that list as soon as it closes, while it still fades out on the screen. A press on it
 * then (the second tap of a double tap) counted as a press beside the sheet below: the
 * sheet closed and took what was typed with it. So a press on any other layer never
 * closes this one; a press on its own veil still does.
 *
 * A layer is a react-aria Popover (`data-trigger`) or an overlay with `LAYER`.
 *
 *   <ModalOverlay {...LAYER} isDismissable shouldCloseOnInteractOutside={(el) => isOwnOutside(el, panel.current)}>
 */
export const LAYER = { 'data-layer': '' };

/** `el`: what was pressed; `panel`: an element inside the layer that would close. */
export function isOwnOutside(el, panel) {
  const layer = el?.closest?.('[data-layer], [data-trigger]');
  return !layer || Boolean(panel && layer.contains(panel));
}
