/**
 * The edge of the stack on this Mac (compose.yaml), in one container:
 *
 *   the door        the site and the API on this Mac's ports, passed on byte by byte
 *   the stand-ins   koott-b's own (deploy/local-aws/flowStandIns.js, mounted as it is): Razorpay and
 *                   Google on 443 under their real names, file storage and sign-in on 8080
 *   the person      port 8090, for the journeys: what somebody does at Razorpay
 *                     POST /pay     { order_id }     pays; answers what Razorpay's window hands the page
 *                     POST /settle  { payment_id }   its refunds go through
 *                     GET  /seen                     what was asked of the stand-ins, the refunds, the calendar's
 *                                                    events, and what koott-b answered to each webhook
 *                   Razorpay's webhooks are signed and sent to the API as Razorpay sends them.
 *
 * Orders, payments and refunds are kept in a volume, so a payment made before a stop can still be
 * refunded after it.
 */
const child = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');

// flowStandIns.js makes its certificate with openssl, which this image does not have: it gets the one
// stack.mjs made, which koott-b trusts (NODE_EXTRA_CA_CERTS).
child.execFileSync = (_command, args) => {
  for (const [flag, file] of [['-keyout', 'tls-key.pem'], ['-out', 'tls-cert.pem']]) fs.copyFileSync(`/stand-ins/${file}`, args[args.indexOf(flag) + 1]);
};
const standIns = require('/stand-ins/flowStandIns.js');

const KEPT = '/home/node/razorpay.json';
const [TLS, NEARBY, TAP] = [8443, 8081, 8082]; // on this container's own 127.0.0.1

const pass = (from, host, to) => net.createServer((a) => {
  const b = net.connect(to, host);
  const end = () => { a.destroy(); b.destroy(); };
  a.on('error', end).on('close', end).pipe(b);
  b.on('error', end).on('close', end).pipe(a);
}).listen(from, '0.0.0.0');

const number = (id) => Number(/_Flow(\d+)$/.exec(id)?.[1] || 0);

async function main() {
  const world = await standIns.start({ dir: '/home/node', ports: { outside: TLS, nearby: NEARBY, tap: TAP }, databaseApi: 'http://rest:3000' });
  const { razorpay: rzp, google } = world;
  Object.assign(rzp.keys, { id: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET, webhook: process.env.RAZORPAY_WEBHOOK_SECRET });

  // What it knew before it was stopped; and its next id comes after every one it gave out.
  const maps = { orders: rzp.orders, payments: rzp.payments, refunds: rzp.refunds, events: google.events };
  let last = 0;
  if (fs.existsSync(KEPT)) {
    const kept = JSON.parse(fs.readFileSync(KEPT, 'utf8'));
    for (const [name, map] of Object.entries(maps)) for (const [id, value] of kept[name]) map.set(id, value);
    const before = Math.max(kept.last, ...['orders', 'payments', 'refunds'].flatMap((k) => kept[k].map(([id]) => number(id))));
    while (last < before) last = number(rzp.webhook('none', {}).headers['x-razorpay-event-id']);
  }
  let written = '';
  const keep = () => {
    const text = JSON.stringify({ last, ...Object.fromEntries(Object.entries(maps).map(([k, m]) => [k, [...m]])) });
    if (text === written) return;
    fs.writeFileSync(`${KEPT}.new`, text);
    fs.renameSync(`${KEPT}.new`, KEPT);
    written = text;
  };
  setInterval(keep, 1000);
  process.on('SIGTERM', () => { keep(); process.exit(0); });

  const told = [];
  async function tell(event, entities) {
    const { raw, headers } = rzp.webhook(event, entities);
    last = number(headers['x-razorpay-event-id']);
    const answer = await fetch('http://api:5001/api/payment/webhook', { method: 'POST', headers, body: raw }).then((r) => r.status, (e) => e.message);
    told.push({ event, answer, order: entities.order?.id, payment: entities.payment?.id });
    return answer;
  }

  const person = {
    async 'POST /pay'({ order_id: id }) {
      const payment = rzp.pay(id);
      setTimeout(() => { tell('payment.captured', { payment, order: rzp.orders.get(id) }); }, 1500); // Razorpay's own notice comes a moment later
      return rzp.handed(payment);
    },
    async 'POST /settle'({ payment_id: id }) {
      const answers = [];
      for (const refund of rzp.refundsOf(id).filter((r) => r.status === 'pending')) {
        refund.status = 'processed';
        answers.push(await tell('refund.processed', { refund, payment: rzp.payments.get(id) }));
      }
      return { answers };
    },
    async 'GET /seen'() { return { calls: world.calls, told, refunds: [...rzp.refunds.values()], events: [...google.events.values()] }; },
    async 'GET /health'() { return { status: 'ok' }; },
  };
  http.createServer(async (req, res) => {
    const say = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const does = person[`${req.method} ${req.url}`];
    if (!does) { say(404, { error: 'no such thing' }); return; }
    try {
      let text = '';
      for await (const part of req) text += part;
      say(200, await does(text ? JSON.parse(text) : {}));
    } catch (e) { say(400, { error: e.message }); }
  }).listen(8090, '0.0.0.0');

  pass(443, '127.0.0.1', TLS);
  pass(8080, '127.0.0.1', NEARBY);
  pass(3000, 'site', 3000);
  pass(5001, 'api', 5001);
}

main().catch((e) => { process.stderr.write(`${e.stack}\n`); process.exit(1); });
