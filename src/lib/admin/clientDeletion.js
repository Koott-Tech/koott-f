/**
 * What the two windows that delete a client say (story 5.8): Clients, and Finance's Users. koott-b keeps
 * payments and receipts without the person, deletes the rest, and refuses with 409 as long as money or a
 * session of the client is still open.
 */
export const DELETION_WORDS =
  'This cannot be undone. The client’s name, contact details, login, notes, chats and files are deleted. Payments and receipts stay, without the name.';

/** A name that could also mean somebody else stays in staff's texts. `answer`: what the DELETE came back with. */
export function namesLeftWords(answer) {
  const n = Number(answer?.data?.namesLeft) || 0;
  if (n < 1) return '';
  return n === 1
    ? '1 text of staff may still name this client. Please look at it.'
    : `${n} texts of staff may still name this client. Please look at them.`;
}
