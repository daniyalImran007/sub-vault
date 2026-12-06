import { isClerkAPIResponseError } from "@clerk/expo";

export const OTP_LENGTH = 6;
/**
 * Must match Clerk Dashboard → User & authentication → Password → minimum length
 * (currently 15 for this instance). The server is the source of truth: if they
 * drift apart, Clerk's own error message is shown.
 */
export const PASSWORD_MIN_LENGTH = 15;
export const RESEND_COOLDOWN_SECONDS = 30;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export const normalizeEmail = (value: string) => value.trim().toLowerCase();

export const validateEmail = (value: string): string | undefined => {
  const email = normalizeEmail(value);
  if (!email) return "Email is required.";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
  return undefined;
};

/** Sign-in only checks presence: the server decides whether it is correct. */
export const validatePasswordPresent = (value: string): string | undefined =>
  value ? undefined : "Password is required.";

export const PASSWORD_RULES = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (v: string) => v.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "letter",
    label: "Contains a letter",
    test: (v: string) => /[a-zA-Z]/.test(v),
  },
  {
    id: "number",
    label: "Contains a number",
    test: (v: string) => /\d/.test(v),
  },
] as const;

/** Sign-up enforces strength locally so users fix it before a round trip. */
export const validateNewPassword = (value: string): string | undefined => {
  if (!value) return "Password is required.";
  const failed = PASSWORD_RULES.find((rule) => !rule.test(value));
  return failed ? `Password needs: ${failed.label.toLowerCase()}.` : undefined;
};

export const validateCode = (value: string): string | undefined => {
  if (!value) return "Enter the code we sent you.";
  if (value.length !== OTP_LENGTH || !/^\d+$/.test(value)) {
    return `The code is ${OTP_LENGTH} digits.`;
  }
  return undefined;
};

/** Maps Clerk's snake_case `paramName` onto the form's field keys. */
const PARAM_TO_FIELD: Record<string, string> = {
  email_address: "email",
  identifier: "email",
  password: "password",
  code: "code",
};

/** Friendlier copy for the errors users hit most. Unknown codes fall back to Clerk's message. */
const FRIENDLY_MESSAGES: Record<string, string> = {
  form_identifier_not_found: "We couldn't find an account with that email.",
  form_password_incorrect: "That password isn't right. Try again or reset it.",
  form_identifier_exists: "An account with this email already exists. Sign in instead.",
  form_password_pwned:
    "This password has appeared in a data breach. Please choose a different one.",
  form_code_incorrect: "That code isn't right. Check your email and try again.",
  verification_expired: "This code has expired. Request a new one.",
  verification_failed: "Too many attempts. Request a new code.",
  too_many_requests: "Too many attempts. Please wait a moment and try again.",
  session_exists: "You're already signed in.",
  strategy_for_user_invalid: "This account doesn't use a password. Contact support.",
};

export interface ParsedAuthError<K extends string> {
  fields: FieldErrors<K>;
  /** A message that belongs to no field: shown as a banner. */
  form?: string;
  code?: string;
}

/**
 * Turns whatever a Clerk call returned or threw into field-level and form-level
 * messages. Never throws.
 */
export function parseAuthError<K extends string>(
  error: unknown,
  allowedFields: readonly K[],
): ParsedAuthError<K> {
  const fields: FieldErrors<K> = {};

  if (isClerkAPIResponseError(error)) {
    let form: string | undefined;
    for (const apiError of error.errors) {
      const message =
        FRIENDLY_MESSAGES[apiError.code] ??
        apiError.longMessage ??
        apiError.message;
      const mapped = PARAM_TO_FIELD[apiError.meta?.paramName ?? ""] as K | undefined;
      if (mapped && allowedFields.includes(mapped) && !fields[mapped]) {
        fields[mapped] = message;
      } else if (!form) {
        form = message;
      }
    }
    return { fields, form, code: error.errors[0]?.code };
  }

  if (error && typeof error === "object" && "message" in error) {
    const e = error as { code?: string; longMessage?: string; message: string };
    return {
      fields,
      form: (e.code && FRIENDLY_MESSAGES[e.code]) || e.longMessage || e.message,
      code: e.code,
    };
  }

  return { fields, form: "Something went wrong. Please try again." };
}

export const hasErrors = (errors: Record<string, string | undefined>) =>
  Object.values(errors).some(Boolean);

/** "jane.doe@acme.com" → "j•••e@acme.com", for "we sent a code to…" copy. */
export const maskEmail = (email: string) => {
  const [local, domain] = email.split("@");
  if (!domain || local.length < 3) return email;
  return `${local[0]}•••${local[local.length - 1]}@${domain}`;
};
