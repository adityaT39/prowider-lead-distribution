import { getDb } from '@/lib/db';
import { enquirySchema, toFieldErrors, type FieldErrors } from '@/lib/enquiry-schema';
import { logger } from '@/lib/logger';
import { submitEnquiry } from '@/server/enquiries';

export interface EnquiryErrorBody {
  message: string;
  fieldErrors?: FieldErrors;
}

const fail = (status: number, body: EnquiryErrorBody) => Response.json(body, { status });

export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => null);
  const parsed = enquirySchema.safeParse(body ?? {});
  if (!parsed.success) {
    return fail(400, {
      message: 'Please check the highlighted fields.',
      fieldErrors: toFieldErrors(parsed.error),
    });
  }

  try {
    const result = await submitEnquiry(getDb(), parsed.data);
    switch (result.outcome) {
      case 'created': {
        const { id, serviceId, status, pendingReason } = result.lead;
        logger.info('Enquiry saved', { leadId: id, serviceId, status, pendingReason });
        return Response.json({ id, status }, { status: 201 });
      }
      case 'duplicate':
        return fail(409, {
          message: 'This mobile number has already been used for an enquiry about this service.',
        });
      case 'unknown-service':
        return fail(400, {
          message: 'Please check the highlighted fields.',
          fieldErrors: { serviceId: 'Choose one of the listed services.' },
        });
    }
  } catch (error) {
    logger.error('Enquiry could not be saved', { error });
    return fail(500, { message: 'Something went wrong. Please try again.' });
  }
}
