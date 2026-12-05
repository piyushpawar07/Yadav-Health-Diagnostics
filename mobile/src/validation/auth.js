// Form checks run on the phone so people get quick feedback. They are for convenience only:
// the backend checks everything again and its answer is the one that counts.
import { z } from 'zod';

// "+91 98765-43210" or "098765 43210" become "9876543210"
export const normalizeMobile = value =>
  String(value ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');

const mobile = z
  .string()
  .transform(normalizeMobile)
  .refine(v => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number.');

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));

// The rule the backend uses when a password is reset (backend/controllers/authController.ts)
export const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;
export const PASSWORD_HINT = 'At least 8 characters, with an uppercase letter, a lowercase letter, a number and one of @ $ ! % * ? & # ^';

export const signInSchema = z.discriminatedUnion('method', [
  z.object({ method: z.literal('email'), identifier: email, password: z.string().min(1, 'Enter your password.') }),
  z.object({ method: z.literal('phone'), identifier: mobile, password: z.string().min(1, 'Enter your password.') }),
]);

export const staffSignInSchema = z.object({
  identifier: email,
  password: z.string().min(1, 'Enter your password.'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.'),
  email,
  phone: mobile,
  password: z.string().regex(STRONG_PASSWORD, PASSWORD_HINT),
  address: z.string().trim().max(300, 'Address is too long.').default(''),
});

export const forgotPasswordSchema = z.object({ email });

// { ok: true, data } or { ok: false, errors: { field: 'first message' } }
export function validate(schema, values) {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data, errors: {} };
  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] ?? 'form';
    errors[field] ??= issue.message;
  }
  return { ok: false, data: null, errors };
}
