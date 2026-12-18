/**
 * The refund policy: the words of /refundpolicy (was /refund-policy), as the page has shown them
 * (story 6.1 moved them here, word for word, from app/refund-policy/page.js, now app/refundpolicy).
 * The h1 is live koott.in's (/refundpolicy): it was "Refund & Cancellation
 * Policy" here, a drift the E6 parity record found (6.1 step 0).
 * LegalLayout draws them: `h2` / `h3` headings, `p` paragraphs, `ul` lists.
 */

export const REFUND_POLICY = {
  title: "Cancellation, Refund & Rescheduling Policy",
  blocks: [
    {
      type: "h2",
      text: "1. Refunds and Rescheduling"
    },
    {
      type: "p",
      text: "\u200bOur policy is based on two simple rules:"
    },
    {
      type: "p",
      text: "Refunds"
    },
    {
      type: "p",
      text: "Any payment, whether for a single session or a package, may be refunded within 30 days from the date of payment, provided that the session has not been booked less than 24 hours before the scheduled session. After 30 days, the payment is no longer eligible for a refund."
    },
    {
      type: "p",
      text: "Rescheduling"
    },
    {
      type: "p",
      text: "A booked session can be rescheduled at no additional cost if the request is made at least 24 hours before the scheduled session time. Requests made less than 24 hours before the session cannot be rescheduled, and the session will not be eligible for a refund."
    },
    {
      type: "h2",
      text: "If you have already used part of a package"
    },
    {
      type: "p",
      text: "If you have purchased a package and have already attended some of the sessions, the sessions you have completed will be charged at the applicable standard session price. The remaining eligible balance will then be refunded to the original payment method."
    },
    {
      type: "h2",
      text: "How your refund is processed"
    },
    {
      type: "p",
      text: "Once a refund is approved, Koott will process the refund within 7 days of the approved refund request. The time taken for the amount to appear in your account may vary depending on your bank, card issuer, payment gateway, or other payment provider."
    },
    {
      type: "h2",
      text: "What if you missed the cancellation or rescheduling deadline?"
    },
    {
      type: "p",
      text: "If you were unable to cancel or reschedule at least 24 hours before your scheduled session, the session will be treated according to our no-show/late cancellation policy."
    }
  ],
};

export default REFUND_POLICY;
