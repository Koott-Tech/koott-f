/**
 * After a staff edit (story 5.8): koott-b answers `paymentSaved: false` when payment details
 * were sent for a session that has no payment of its own. `answer` is koott-b's answer or its
 * `data`; '' when there is nothing to say (koott-b before 5.8 never sends the field).
 */
export const paymentNote = (answer) => (
  answer?.paymentSaved === false || answer?.data?.paymentSaved === false
    ? 'This session has no payment, so the payment details were not saved.'
    : ''
);
