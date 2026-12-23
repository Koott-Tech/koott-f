/**
 * How "Continue with Google" works in this build (story 4.1).
 *
 *   NEXT_PUBLIC_GOOGLE_SIGN_IN  supabase (also when missing or empty): through Supabase's
 *                               Google provider, as always (./auth)
 *                               direct: koott-b sends the person to Google itself
 *                               (./googleDirect); nothing calls Supabase
 *
 * The same two words as koott-b's GOOGLE_SIGN_IN, and the two belong together. When they
 * differ nobody is signed in: koott-b answers 503 or 401 and the person sees the usual words.
 * Any other value stops the build, so a slip of the pen never picks one quietly.
 *
 * next.config.mjs imports this file, so it is plain, erasable TypeScript with no imports,
 * like ./config.
 */

const WORDS = ['supabase', 'direct'];

// Written out in full so Next inlines the value into browser code.
export const isGoogleSignInDirect = (): boolean => process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === 'direct';

/** Throws when the setting is a word it does not have. */
export function assertGoogleSignInSetting(): void {
  const value = process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN;
  if (value && !WORDS.includes(value)) {
    throw new Error(`NEXT_PUBLIC_GOOGLE_SIGN_IN must be one of: ${WORDS.join(', ')} (or not set, which means supabase).`);
  }
}
