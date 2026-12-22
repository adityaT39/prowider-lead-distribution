import { cookies } from 'next/headers';
import { readSecret } from '@/lib/env';
import {
  ACCESS_HOURS,
  createAccessToken,
  isCorrectPassword,
  isValidAccessToken,
} from './access-token';

const COOKIE = 'test-tools-access';

export async function hasAccess(): Promise<boolean> {
  const token = (await cookies()).get(COOKIE)?.value;
  return isValidAccessToken(token, readSecret('TEST_TOOLS_PASSWORD'));
}

/** Gives this browser access when the password is right. */
export async function requestAccess(entered: string): Promise<boolean> {
  const password = readSecret('TEST_TOOLS_PASSWORD');
  if (!isCorrectPassword(entered, password)) return false;

  (await cookies()).set(COOKIE, createAccessToken(password), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: ACCESS_HOURS * 3_600,
    path: '/test-tools',
  });
  return true;
}
