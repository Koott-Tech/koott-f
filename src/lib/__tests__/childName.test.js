// koott-b stores "Not provided" for a client whom staff made without a child: every list then showed
// that instead of the client's name (found in the joint run of story 5.3). Everybody is made up.
import { childNameOf } from '../childName';
import { clientName as inBookings } from '../../components/admin/bookings/bookingFormat';
import { clientName as inAssessments } from '../../components/admin/assessments/assessmentFormat';
import { clientName as inRescheduling } from '../../components/admin/rescheduling/rescheduleFormat';

const asha = (child_name) => ({ first_name: 'Asha', last_name: 'Sample', child_name });

test.each(['Not provided', 'not provided ', 'Pending', 'Update', 'N/A', 'null', '', '  ', null, undefined])('%j is no name', (filler) => {
  expect(childNameOf(asha(filler))).toBe('');
  expect(inBookings({ client: asha(filler) })).toBe('Asha Sample');
  expect(inAssessments(asha(filler))).toBe('Asha Sample');
  expect(inRescheduling({ client: asha(filler) })).toBe('Asha Sample');
});

test("a child's own name still comes first", () => {
  expect(childNameOf(asha(' Anya '))).toBe('Anya');
  expect(inBookings({ client: asha('Anya') })).toBe('Anya');
  expect(inAssessments(asha('Anya'))).toBe('Anya');
  expect(inRescheduling({ client: asha('Anya') })).toBe('Anya');
  expect(childNameOf(null)).toBe('');
});
