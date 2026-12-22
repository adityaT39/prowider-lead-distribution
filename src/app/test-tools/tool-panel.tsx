'use client';

import { useState, useTransition, type SubmitEvent } from 'react';
import type { ToolResult } from '@/server/test-tools/tool-result';
import { runTool } from './actions';
import styles from './test-tools.module.css';

interface ToolPanelProps {
  providers: { id: number; name: string }[];
  isMailServerDown: boolean;
}

/** One form with a button for each tool. The value of the pressed button names the tool. */
export function ToolPanel({ providers, isMailServerDown }: ToolPanelProps) {
  const [result, setResult] = useState<ToolResult | null>(null);
  const [isPending, startTransition] = useTransition();

  /** An event handler instead of a form action, because React clears the choices after an action. */
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startTransition(async () => {
      try {
        setResult(await runTool(form));
      } catch {
        setResult({ title: 'No answer from the server', ok: false, details: ['Try again.'] });
      }
    });
  }

  return (
    <form onSubmit={submit}>
      <fieldset className={styles.group} disabled={isPending}>
        <legend>Leads</legend>
        <label>
          Service
          <select name="serviceId">
            <option value="0">All services in turn</option>
            <option value="1">Service 1</option>
            <option value="2">Service 2</option>
            <option value="3">Service 3</option>
          </select>
        </label>
        <button name="tool" value="generate-1">
          Generate a test lead
        </button>
        <button name="tool" value="generate-10">
          Generate 10 leads simultaneously
        </button>
        <button name="tool" value="generate-20">
          Generate 20 leads simultaneously
        </button>
      </fieldset>

      <fieldset className={styles.group} disabled={isPending}>
        <legend>Payments</legend>
        <label>
          Provider
          <select name="providerId">
            {providers.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button name="tool" value="payment-success">
          Simulate successful payment
        </button>
        <button name="tool" value="payment-failure">
          Simulate failed payment
        </button>
        <button name="tool" value="payment-duplicate">
          Trigger duplicate webhook events
        </button>
        <button name="tool" value="payment-invalid-signature">
          Test an invalid webhook signature
        </button>
      </fieldset>

      <fieldset className={styles.group} disabled={isPending}>
        <legend>Failures and retries</legend>
        <button name="tool" value={isMailServerDown ? 'mail-up' : 'mail-down'}>
          {isMailServerDown ? 'Make emails work again' : 'Make emails fail'}
        </button>
        <button name="tool" value="retry-allocations">
          Retry pending allocations
        </button>
        <button name="tool" value="retry-notifications">
          Retry failed notifications
        </button>
      </fieldset>

      <section className={styles.result} role="status" aria-label="Result">
        {isPending && <p>Running…</p>}
        {!isPending && !result && <p>Press a button to see its result here.</p>}
        {!isPending && result && (
          <>
            <h2>
              {result.ok ? 'Passed' : 'Problem'}: {result.title}
            </h2>
            <ul>
              {result.details.map((detail, index) => (
                <li key={index}>{detail}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    </form>
  );
}
