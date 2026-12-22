import { createHmac, timingSafeEqual } from 'node:crypto';

export const SIGNATURE_HEADER = 'x-webhook-signature';

/** Signs the exact body text with HMAC-SHA256, as payment gateways do. */
export function signWebhook(body: string, secret: string): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

/** Compares in constant time, so the response time does not reveal the right signature. */
export function isValidSignature(body: string, signature: string | null, secret: string): boolean {
  const expected = Buffer.from(signWebhook(body, secret));
  const received = Buffer.from(signature ?? '');
  return received.length === expected.length && timingSafeEqual(received, expected);
}
