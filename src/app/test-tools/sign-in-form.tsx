'use client';

import { useActionState } from 'react';
import { signIn } from './actions';
import styles from './test-tools.module.css';

export function SignInForm() {
  const [error, submit, isPending] = useActionState(signIn, null);

  return (
    <form action={submit} className={styles.group}>
      <p>This page changes data, so it needs a password.</p>
      <label>
        Password
        <input type="password" name="password" autoComplete="current-password" required />
      </label>
      <button type="submit" disabled={isPending}>
        Open the test tools
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
