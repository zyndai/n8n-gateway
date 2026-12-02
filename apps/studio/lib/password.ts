// A password for a developer's n8n account (docs/DEVELOPER_PORTAL_PLAN.md, P1.5). n8n wants 8-64 characters with an
// upper case letter, a lower case letter and a digit. These are 20 long, drawn with `crypto.randomInt` from an
// alphabet that leaves out look-alikes (0 O 1 l I), because the person copies them by eye as well as by button.
import { randomInt } from 'node:crypto';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGIT = '23456789';
const ALL = UPPER + LOWER + DIGIT;

export const PASSWORD_LENGTH = 20;

const pick = (set: string): string => set.charAt(randomInt(set.length));

/** One of each class first, the rest from everything, then shuffled (Fisher-Yates with a secure source). */
export function generatePassword(length = PASSWORD_LENGTH): string {
  const chars = [pick(UPPER), pick(LOWER), pick(DIGIT)];
  while (chars.length < length) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }
  return chars.join('');
}

/** What n8n itself will accept: 8-64 characters, one upper case letter, one lower case letter, one digit. */
export function isAcceptablePassword(p: string): boolean {
  return p.length >= 8 && p.length <= 64 && /[A-Z]/.test(p) && /[a-z]/.test(p) && /\d/.test(p);
}
