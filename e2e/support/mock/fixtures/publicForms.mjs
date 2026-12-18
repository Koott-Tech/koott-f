// The public forms koott-f relays from its own routes (story 12.2): POST /leads/inbound
// (app/api/contact) and POST /events/workshop-register (app/api/events/workshop-register),
// and (story U1) POST /newsletter/subscribe (app/api/newsletter/subscribe, the old address),
// answered as koott-b answers them. The Next server calls these, so a journey reads what
// arrived (body and headers: x-koott-relay, X-Forwarded-For) from the HTTP mock's
// GET /__requests?path=…, and turns a refusal on with PUT /__switch:
//   leadsRateLimited / workshopRateLimited → 429, koott-b's limiter body
//   leadsDown → 500 (the lead was not saved)

/** koott-b's limiter answer (middleware/security.js RATE_LIMITED_BODY; /leads/inbound's has no code). */
export const RATE_LIMITED_MESSAGE = 'Too many requests, please try again later.';
export const WORKSHOP_SAVED_MESSAGE = "Thank you — we've received your registration.";

/** POST /leads/inbound (leadsController.inboundLead): 201 { success, data: { saved } }. */
export function inboundLead(ctx) {
  const on = ctx.state.switches;
  if (on.leadsRateLimited) return ctx.raw(429, { success: false, message: RATE_LIMITED_MESSAGE });
  if (on.leadsDown) return ctx.raw(500, { success: false, message: 'Something went wrong', code: 'INTERNAL' });
  return ctx.raw(201, { success: true, data: { saved: true } });
}

/** POST /events/workshop-register (routes/events.js): 200 { success, message, data: null }. */
export function workshopRegister(ctx) {
  if (ctx.state.switches.workshopRateLimited) {
    return ctx.raw(429, { success: false, message: RATE_LIMITED_MESSAGE, code: 'RATE_LIMITED' });
  }
  return ctx.raw(200, { success: true, message: WORKSHOP_SAVED_MESSAGE, data: null });
}

/**
 * POST /newsletter/subscribe (koott-b routes/newsletter.js): 200 { success, message,
 * data: { subscribed: true } } for { email, consent: true }; 400 INVALID_EMAIL /
 * CONSENT_REQUIRED otherwise, as koott-b answers.
 */
export function newsletterSubscribe(ctx) {
  const b = ctx.body && typeof ctx.body === 'object' ? ctx.body : {};
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return ctx.raw(400, { success: false, message: 'Invalid email', code: 'INVALID_EMAIL' });
  if (b.consent !== true) return ctx.raw(400, { success: false, message: 'Consent required', code: 'CONSENT_REQUIRED' });
  return ctx.raw(200, { success: true, message: 'Subscribed', data: { subscribed: true } });
}
