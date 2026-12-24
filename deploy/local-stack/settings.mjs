// The settings file of the stack on this Mac: made from settings.example, read back, never printed.
import crypto from 'node:crypto';

const made = () => crypto.randomBytes(24).toString('hex');

/** The key koott-b uses at PostgREST, as Supabase's service_role key is made. */
function serviceToken(secret, now = Math.floor(Date.now() / 1000)) {
  const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: 'koott-whole-local', role: 'service_role', iat: now, exp: now + 10 * 365 * 86400 })}`;
  return `${body}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`;
}

export const readSettings = (text) => Object.fromEntries(text.split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

/** The text of a new settings file. `present`: a file that is there already, whose values stay. */
export function newSettings(example, present = '') {
  const values = readSettings(present);
  const filled = example.replace(/^([A-Z_]+)=(.*)$/gm, (_, name, value) => {
    values[name] ??= value === '<made up>' ? made() : value;
    return `${name}=${values[name]}`;
  });
  return filled.replace('<service role token>', () => serviceToken(values.PGRST_JWT_SECRET));
}

/** A shell's variables without those of the stack's settings and without Compose's own (COMPOSE_*). */
export function withoutSettings(env, example) {
  const settings = readSettings(example);
  return Object.fromEntries(Object.entries(env).filter(([name]) => !Object.hasOwn(settings, name) && !name.startsWith('COMPOSE_')));
}
