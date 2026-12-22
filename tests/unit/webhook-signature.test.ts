import { expect, it } from 'vitest';
import { isValidSignature, signWebhook } from '@/server/payments/webhook-signature';

const body = '{"id":"evt_1"}';
const signature = signWebhook(body, 'secret');

it('accepts the signature of the exact body', () => {
  expect(isValidSignature(body, signature, 'secret')).toBe(true);
});

it.each([
  { problem: 'a missing signature', received: null },
  { problem: 'a wrong signature', received: `sha256=${'0'.repeat(64)}` },
  { problem: 'the signature of another body', received: signWebhook(`${body} `, 'secret') },
  { problem: 'a signature made with another secret', received: signWebhook(body, 'other') },
])('rejects $problem', ({ received }) => {
  expect(isValidSignature(body, received, 'secret')).toBe(false);
});
