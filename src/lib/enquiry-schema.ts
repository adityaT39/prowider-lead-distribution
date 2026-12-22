import { z } from 'zod';
import { isStorableText } from './storable-text';

/** Reduces an Indian mobile number to ten digits, so +91 or spaces cannot bypass the duplicate rule. */
export function normalizeMobileNumber(input: string): string {
  return input.replace(/[\s()-]/g, '').replace(/^(?:\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '');
}

const requiredText = (label: string, maxLength: number) =>
  z
    .string(`Enter ${label}.`)
    .trim()
    .min(1, `Enter ${label}.`)
    .max(maxLength, `Use at most ${maxLength} characters.`)
    .refine(isStorableText, 'Remove the unreadable character.');

/** Shared by the form and the API, so both apply the same rules. */
export const enquirySchema = z.object({
  customerName: requiredText('your name', 100),
  mobileNumber: z
    .string('Enter your mobile number.')
    .transform(normalizeMobileNumber)
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.')),
  city: requiredText('your city', 100),
  serviceId: z.coerce
    .number('Choose a service.')
    .pipe(z.int32('Choose a service.').positive('Choose a service.')),
  description: requiredText('a description of what you need', 2000),
});

export type Enquiry = z.infer<typeof enquirySchema>;
export type EnquiryField = keyof Enquiry;
export type FieldErrors = Partial<Record<EnquiryField, string>>;

/** Keeps the first problem of each field. */
export function toFieldErrors(error: z.ZodError<Enquiry>): FieldErrors {
  const { fieldErrors } = z.flattenError(error);
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
  );
}
