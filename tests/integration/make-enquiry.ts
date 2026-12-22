import type { Enquiry } from '@/lib/enquiry-schema';

/** Builds a valid enquiry. A different `index` gives a different customer. */
export const makeEnquiry = (serviceId: number, index = 0): Enquiry => ({
  customerName: `Customer ${index}`,
  mobileNumber: String(9_000_000_000 + index),
  city: 'Pune',
  serviceId,
  description: 'Two rooms to pack and move.',
});
