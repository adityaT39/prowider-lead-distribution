'use client';

import { useState } from 'react';
import type { DashboardProvider } from '@/server/dashboard';
import styles from './dashboard.module.css';

const PAYMENT_TEXT = {
  PENDING: 'payment pending',
  SUCCEEDED: 'last payment succeeded',
  FAILED: 'last payment failed',
};

async function requestSubscription(providerId: number): Promise<boolean> {
  try {
    const response = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Shows what the database says. The button only creates a pending payment. */
export function Subscription({ provider }: { provider: DashboardProvider }) {
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const { id, isSubscribed, lastPaymentStatus } = provider;

  async function subscribe() {
    setState('sending');
    setState((await requestSubscription(id)) ? 'idle' : 'failed');
  }

  return (
    <div>
      <dt>Subscription</dt>
      <dd className={styles.subscription}>
        {isSubscribed ? 'Active' : 'Not active'}
        {lastPaymentStatus && ` (${PAYMENT_TEXT[lastPaymentStatus]})`}
        <button
          type="button"
          disabled={state === 'sending' || lastPaymentStatus === 'PENDING'}
          onClick={subscribe}
        >
          Subscribe
        </button>
        {state === 'failed' && <span role="alert">Please try again.</span>}
      </dd>
    </div>
  );
}
