import { describe, expect, it } from 'vitest';
import { enquirySchema, normalizeMobileNumber, toFieldErrors } from '@/lib/enquiry-schema';

const formValues = {
  customerName: '  Asha Rao ',
  mobileNumber: '+91 99999 99999',
  city: 'Pune',
  serviceId: '1',
  description: 'Two rooms to pack and move.',
};

function errorsFor(changes: Record<string, unknown>) {
  const result = enquirySchema.safeParse({ ...formValues, ...changes });
  return result.success ? {} : toFieldErrors(result.error);
}

describe('normalizeMobileNumber', () => {
  it.each(['9999999999', '+919999999999', '919999999999', '09999999999', '+91 99999-99999'])(
    'reduces %s to ten digits',
    (input) => expect(normalizeMobileNumber(input)).toBe('9999999999'),
  );

  it('keeps a ten-digit number that starts with 91', () => {
    expect(normalizeMobileNumber('9198765432')).toBe('9198765432');
  });
});

describe('enquirySchema', () => {
  it('cleans up valid form values', () => {
    expect(enquirySchema.parse(formValues)).toEqual({
      ...formValues,
      customerName: 'Asha Rao',
      mobileNumber: '9999999999',
      serviceId: 1,
    });
  });

  it('reports every missing field', () => {
    const result = enquirySchema.safeParse({});
    expect(Object.keys(toFieldErrors(result.error!)).sort()).toEqual(
      Object.keys(formValues).sort(),
    );
  });

  it.each(['12345', '5999999999', '99999999999', 'not a number', ''])(
    'rejects the mobile number "%s"',
    (mobileNumber) => {
      expect(errorsFor({ mobileNumber })).toEqual({
        mobileNumber: 'Enter a valid 10-digit mobile number.',
      });
    },
  );

  it.each(['', '0', '1.5', 'abc', '99999999999'])('rejects the service "%s"', (serviceId) => {
    expect(errorsFor({ serviceId })).toEqual({ serviceId: 'Choose a service.' });
  });

  it('rejects text that is blank or too long', () => {
    expect(errorsFor({ city: '   ' })).toEqual({ city: 'Enter your city.' });
    expect(errorsFor({ customerName: 'a'.repeat(101) })).toEqual({
      customerName: 'Use at most 100 characters.',
    });
  });

  it('rejects a character that PostgreSQL cannot store', () => {
    expect(errorsFor({ city: 'Pu\0ne' })).toEqual({ city: 'Remove the unreadable character.' });
  });
});
