'use client';

import { useState, type FormEvent } from 'react';
import type { EnquiryErrorBody } from '@/app/api/enquiries/route';
import { FormField } from '@/components/form-field';
import { enquirySchema, toFieldErrors, type Enquiry, type FieldErrors } from '@/lib/enquiry-schema';
import styles from './page.module.css';

type FormStatus =
  | { state: 'editing' }
  | { state: 'submitting' }
  | { state: 'submitted' }
  | { state: 'failed'; message: string; fieldErrors?: FieldErrors };

async function postEnquiry(enquiry: Enquiry): Promise<FormStatus> {
  try {
    const response = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(enquiry),
    });
    if (response.ok) return { state: 'submitted' };
    return { state: 'failed', ...((await response.json()) as EnquiryErrorBody) };
  } catch {
    return { state: 'failed', message: 'We could not reach the server. Please try again.' };
  }
}

export function EnquiryForm({ services }: { services: { id: number; name: string }[] }) {
  const [status, setStatus] = useState<FormStatus>({ state: 'editing' });
  const errors = status.state === 'failed' ? (status.fieldErrors ?? {}) : {};

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = enquirySchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      setStatus({
        state: 'failed',
        message: 'Please check the highlighted fields.',
        fieldErrors: toFieldErrors(parsed.error),
      });
      return;
    }

    setStatus({ state: 'submitting' });
    const result = await postEnquiry(parsed.data);
    if (result.state === 'submitted') form.reset();
    setStatus(result);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <FormField name="customerName" label="Customer name" error={errors.customerName}>
        {(control) => <input {...control} autoComplete="name" />}
      </FormField>
      <FormField name="mobileNumber" label="Mobile number" error={errors.mobileNumber}>
        {(control) => <input {...control} type="tel" autoComplete="tel" />}
      </FormField>
      <FormField name="city" label="City" error={errors.city}>
        {(control) => <input {...control} autoComplete="address-level2" />}
      </FormField>
      <FormField name="serviceId" label="Service type" error={errors.serviceId}>
        {(control) => (
          <select {...control} defaultValue="">
            <option value="">Choose a service</option>
            {services.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField
        name="description"
        label="Description of the requirement"
        error={errors.description}
      >
        {(control) => <textarea {...control} rows={5} />}
      </FormField>

      <button className={styles.submit} type="submit" disabled={status.state === 'submitting'}>
        {status.state === 'submitting' ? 'Submitting…' : 'Submit'}
      </button>

      <div aria-live="polite">
        {status.state === 'submitted' && (
          <p className={styles.success}>Thank you. Your enquiry has been received.</p>
        )}
        {status.state === 'failed' && <p className={styles.failure}>{status.message}</p>}
      </div>
    </form>
  );
}
