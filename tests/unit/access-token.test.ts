import { expect, it } from 'vitest';
import {
  createAccessToken,
  isCorrectPassword,
  isValidAccessToken,
} from '@/server/test-tools/access-token';

const now = Date.now();
const token = createAccessToken('right password', now);

it('compares passwords', () => {
  expect(isCorrectPassword('right password', 'right password')).toBe(true);
  expect(isCorrectPassword('wrong password', 'right password')).toBe(false);
  expect(isCorrectPassword('', 'right password')).toBe(false);
});

it('accepts a token until it expires', () => {
  const hours = (count: number) => now + count * 3_600_000;
  expect(isValidAccessToken(token, 'right password', hours(7))).toBe(true);
  expect(isValidAccessToken(token, 'right password', hours(9))).toBe(false);
});

it.each([
  { problem: 'missing', value: undefined },
  { problem: 'empty', value: '' },
  { problem: 'made with another password', value: createAccessToken('other password', now) },
  { problem: 'extended by the visitor', value: `9${token}` },
  { problem: 'unsigned', value: `${now * 2}.` },
])('rejects a token that is $problem', ({ value }) => {
  expect(isValidAccessToken(value, 'right password', now)).toBe(false);
});
