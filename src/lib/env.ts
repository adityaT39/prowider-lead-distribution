import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

/** Needed only by the features that use them, so the rest of the site works without them. */
const secretSchemas = {
  /** Shared with the payment gateway to sign webhooks. */
  PAYMENT_WEBHOOK_SECRET: z.string().min(32),
  /** Opens the testing page. */
  TEST_TOOLS_PASSWORD: z.string().min(8),
};

export type Env = z.infer<typeof envSchema>;
type Source = Record<string, string | undefined>;

/** Validates variables and names every bad one, without printing its value. */
function validate<Schema extends z.ZodType>(schema: Schema, source: Source): z.infer<Schema> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid environment variables. ${problems.join('; ')}`);
}

export const readEnv = (source: Source = process.env): Env => validate(envSchema, source);

export function readSecret(name: keyof typeof secretSchemas, source: Source = process.env): string {
  return validate(z.object({ [name]: secretSchemas[name] }), source)[name]!;
}
