import { createHmac, timingSafeEqual } from 'node:crypto';

export const ACCESS_HOURS = 8;

const sign = (text: string, password: string) =>
  createHmac('sha256', password).update(text).digest('hex');

function isEqual(a: string, b: string): boolean {
  const [first, second] = [Buffer.from(a), Buffer.from(b)];
  return first.length === second.length && timingSafeEqual(first, second);
}

/** Compares signatures instead of the texts, so neither the time nor the length gives a hint. */
export const isCorrectPassword = (entered: string, password: string): boolean =>
  isEqual(sign('password', entered), sign('password', password));

/** Creates a token that proves the password was entered. Changing the password ends its use. */
export function createAccessToken(password: string, now = Date.now()): string {
  const expiresAt = String(now + ACCESS_HOURS * 3_600_000);
  return `${expiresAt}.${sign(expiresAt, password)}`;
}

export function isValidAccessToken(
  token: string | undefined,
  password: string,
  now = Date.now(),
): boolean {
  const [expiresAt = '', signature = ''] = (token ?? '').split('.');
  return isEqual(signature, sign(expiresAt, password)) && Number(expiresAt) > now;
}
