/**
 * What a finance row's session type reads as. Couple comes from `is_couple`
 * (story 5.5, criterion 5): an old Wix couple package is stored as `package`, so
 * the stored type alone would call it a plain package. A row without `is_couple`
 * (the API before 5.5) keeps the text it had.
 *
 *   sessionTypeText({ session_type: 'package', is_couple: true })  → 'Couple package'
 */
export function sessionTypeText(row, text) {
  const own = text ?? (row?.package_label || row?.session_type_label || row?.session_type || '');
  const plain = String(own).replace(/_/g, ' ');
  if (row?.is_couple !== true || /couple|cpl/i.test(plain)) return plain;
  if (/package/i.test(plain)) return plain.replace(/package/i, (word) => (word === 'Package' && plain !== word ? 'Couple Package' : 'Couple package'));
  return !plain || /^individual/i.test(plain) ? 'Couple' : `Couple ${plain}`;
}
