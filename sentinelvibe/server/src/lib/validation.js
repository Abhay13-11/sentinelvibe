import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters long.')
  .max(128, 'Password must be at most 128 characters long.')
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), {
    message: 'Password must include uppercase, lowercase, and numeric characters.',
  });

export const registerSchema = z.object({
  email: z.string().trim().email('Valid email is required.').max(254).transform((v) => v.toLowerCase()),
  password: passwordSchema,
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required.').max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required.').max(254).transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  aiConsentGranted: z.boolean().optional(),
});

export function normalizeDomainInput(input) {
  const raw = String(input || '').trim().toLowerCase();
  if (!raw) throw new Error('Domain is required.');

  let parsed;
  if (raw.includes('://')) {
    parsed = new URL(raw);
  } else {
    parsed = new URL(`https://${raw}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http and https domains are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Credentials are not allowed in domain.');
  }
  // Exact hostname (include non-default port if explicitly supplied for local testing)
  const hostname = parsed.hostname.replace(/\.$/, '');
  if (!hostname || hostname.includes('*')) {
    throw new Error('Wildcard or empty hostnames are not allowed.');
  }
  return parsed.port ? `${hostname}:${parsed.port}` : hostname;
}

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters.').max(100),
  primaryDomain: z
    .string()
    .trim()
    .min(1, 'Primary domain is required.')
    .max(255)
    .refine(
      (value) => {
        try {
          normalizeDomainInput(value);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid hostname (no wildcards or credentials).' }
    )
    .transform((value) => normalizeDomainInput(value)),
});

export const startVerificationSchema = z.object({
  method: z.enum(['DNS_TXT', 'HTTP_WELL_KNOWN']).default('DNS_TXT'),
});

export const createScanSchema = z.object({
  targetUrl: z.string().trim().url('A valid http:// or https:// target URL is required.').max(2048).optional(),
  scanProfile: z.enum(['passive_safe']).default('passive_safe'),
  aiEnabled: z.boolean().default(false),
});

export const updateFindingStatusSchema = z.object({
  status: z.enum(['OPEN', 'DISPUTED', 'FALSE_POSITIVE', 'RESOLVED']),
});

export const updateQuotaConfigSchema = z.object({
  freeScanQuota: z.coerce.number().int().min(1).max(10000),
  maxScanConcurrency: z.coerce.number().int().min(1).max(20),
});

export function validate(schema, target = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details,
        },
      });
    }
    req[target] = parsed.data;
    return next();
  };
}
