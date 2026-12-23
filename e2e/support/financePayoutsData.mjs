// Made-up payouts for the finance journey (story 5.5, criteria 3, 4 and 8), as
// koott-b's contract sends them: Gauri has two completed sessions and one
// no-show due (₹1,800) and one still to be held (₹600), Hema and Jaya one due
// each, and Indu was paid earlier, for two sessions of a package sold below her rate:
// Koott's share is −₹233.33 on each. Marking as paid moves the rows; for Jaya the
// answer's amounts are not those of her sessions. `state` can make a read, the
// next Mark as paid or the receipt's e-mail fail; `calls` keeps what the page asked.

const RATE = { session_amount: 1000, doctor_wallet: 600, company_commission: 400 };
const session = (id, client_name, date, status, payout_status) => ({
  session_id: id, session_date: date, client_name, client_email: `${id}@example.test`, booked_at: `${date}T03:30:00.000Z`,
  session_type: 'individual', session_type_label: 'Individual', is_couple: false, session_sequence: 'followup', session_sequence_label: 'Follow-up',
  is_first_session: false, is_package_first_for_client: false, package_session_number: null, session_count: 1, ...RATE, status, payout_status,
});
const loss = (s) => ({ ...s, session_type: 'package', session_type_label: 'Package', session_amount: 366.67, company_commission: -233.33 });
const person = (id, first_name, last_name) => ({ id, first_name, last_name, email: `${first_name.toLowerCase()}@therapist.example.test`, phone: null, cover_image_url: null });

export function payoutsMock() {
  const state = { failPending: false, failCompleted: false, failEmail: false, loseEmail: false, refuse: null };
  const calls = [];
  const people = {
    t1: person('t1', 'Gauri', 'Noshow'), t2: person('t2', 'Hema', 'Example'), t3: person('t3', 'Indu', 'Sample'), t4: person('t4', 'Jaya', 'Differs'),
  };
  const sessions = {
    t1: [
      session('s1', 'Made Up One', '2026-12-02', 'completed', 'pending'), session('s2', 'Made Up Two', '2026-12-04', 'completed', 'pending'),
      session('s3', 'Made Up Three', '2026-12-05', 'no_show', 'pending'), session('s4', 'Made Up Four', '2026-12-22', 'booked', 'not_due'),
    ],
    t2: [session('s5', 'Made Up Five', '2026-12-03', 'completed', 'pending')],
    t3: [loss(session('s6', 'Made Up Six', '2026-12-01', 'completed', 'paid')), loss(session('s7', 'Made Up Seven', '2026-12-02', 'completed', 'paid'))],
    t4: [session('s8', 'Made Up Eight', '2026-12-06', 'completed', 'pending')],
  };
  const sum = (rows, key) => Math.round(rows.reduce((t, s) => t + s[key], 0) * 100) / 100;
  const failed = (what) => ({ success: false, message: `Internal server error while fetching ${what} payouts`, error: null, statusCode: 400, code: 'INTERNAL_ERROR' });
  const wanted = (query) => Object.keys(people).filter((id) => !query.get('psychologistId') || query.get('psychologistId') === id);
  const details = (query, rows) => (query.get('listOnly') === 'true' ? [] : rows);

  const api = {
    'GET /finance/payouts/pending': ({ query, raw }) => {
      calls.push(['pending', Object.fromEntries(query)]);
      if (state.failPending) return raw(500, failed('pending'));
      const payouts = wanted(query).map((id) => {
        const rows = sessions[id].filter((s) => s.payout_status !== 'paid');
        const due = rows.filter((s) => s.payout_status === 'pending');
        const later = rows.filter((s) => s.payout_status === 'not_due');
        return rows.length ? {
          id, psychologist_id: id, psychologist: people[id], total_sessions: rows.length, profile_total_sessions: rows.length,
          completed_sessions: due.length, upcoming_sessions: later.length, cancelled_sessions: null, session_counts_by_type: { individual: rows.length },
          total_doctor_wallet: sum(due, 'doctor_wallet'), pending_payout_amount: sum(due, 'doctor_wallet'), total_company_commission: sum(due, 'company_commission'),
          profile_company_earnings: sum(rows, 'company_commission'), profile_gross_revenue: sum(rows, 'session_amount'), profile_doctor_earnings: sum(due, 'doctor_wallet'),
          profile_payout_paid: null, profile_payout_not_due: sum(later, 'doctor_wallet'), not_due_payout: sum(later, 'doctor_wallet'), not_due_company_earnings: sum(later, 'company_commission'),
          payout_state: due.length ? 'pending' : 'not_due', payment_status: 'pending', has_payable_sessions: due.length > 0, can_mark_paid: due.length > 0,
          session_details: details(query, rows),
        } : null;
      }).filter(Boolean);
      return { payouts, month: 12, year: 2026, month_name: 'December 2026', dateFrom: query.get('dateFrom'), dateTo: query.get('dateTo') };
    },
    'GET /finance/payouts/doctors': ({ query, raw }) => {
      calls.push(['completed', Object.fromEntries(query)]);
      if (state.failCompleted) return raw(500, failed('doctor'));
      const payouts = wanted(query).map((id) => {
        const rows = sessions[id].filter((s) => s.payout_status === 'paid');
        return rows.length ? {
          psychologist_id: id, psychologist: people[id], total_sessions: rows.length, total_company_commission: sum(rows, 'company_commission'),
          total_doctor_wallet: sum(rows, 'doctor_wallet'), session_counts_by_type: { individual: rows.length }, session_details: details(query, rows),
        } : null;
      }).filter(Boolean);
      return { payouts };
    },
    'POST /finance/payouts/mark-paid': ({ body, raw }) => {
      calls.push(['mark', body]);
      if (state.refuse) return raw(state.refuse.status, { success: false, message: state.refuse.message, code: state.refuse.code });
      const paid = sessions[body.psychologist_id].filter((s) => body.sessionIds.includes(s.session_id) && s.payout_status === 'pending');
      paid.forEach((s) => { s.payout_status = 'paid'; });
      const gross = sum(paid, 'doctor_wallet') - (body.psychologist_id === 't4' ? 100 : 0);
      return { id: 'payout-1', psychologist_id: body.psychologist_id, tds_amount: gross / 10, tds_percentage: 10, net_payout: gross * 0.9, status: 'paid', session_count: paid.length, total_doctor_wallet: gross };
    },
    'POST /finance/receipts/send-email': ({ body, raw }) => {
      calls.push(['email', { to: body.to, receiptNo: body.receiptNo }]);
      if (state.loseEmail) return raw(504, { message: 'Endpoint request timed out' }); // the gateway's, not koott-b's
      return state.failEmail ? raw(502, { success: false, message: 'The mail server did not take it', code: 'EMAIL_FAILED' }) : {};
    },
  };
  return { api, state, calls };
}
