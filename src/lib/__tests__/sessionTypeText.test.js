/** @jest-environment node */
import { sessionTypeText } from '@/lib/sessionTypeText';

test.each([
  [{ session_type: 'package', is_couple: true }, 'Couple package'],
  [{ package_label: 'Package 1/3', session_type: 'package', is_couple: true }, 'Couple Package 1/3'],
  [{ session_type_label: 'Couple Package 1/3', session_type: 'couple_package_3', is_couple: true }, 'Couple Package 1/3'],
  [{ session_type: 'individual', is_couple: true }, 'Couple'],
  [{ session_type: 'couple', is_couple: true }, 'couple'],
  [{ session_type: 'package', is_couple: false }, 'package'],
  [{ session_type: 'couple_package_3' }, 'couple package 3'],
  [{ session_type: 'individual' }, 'individual'],
  [{}, ''],
])('%j → %s', (row, text) => expect(sessionTypeText(row)).toBe(text));
