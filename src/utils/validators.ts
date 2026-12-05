import type { FieldErrors } from "../types";

export type PasswordStrength = "weak" | "fair" | "strong";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateName(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your full name.";
  if (trimmed.length < 3) return "Your name must be at least 3 characters.";
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u.test(trimmed)) {
    return "Use letters, spaces, hyphens or apostrophes only.";
  }
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(trimmed)) return "Enter a valid email address, for example name@hospital.com.";
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your phone number.";
  const digits = trimmed.replace(/[\s()-]/g, "");
  if (!/^\+?\d{8,15}$/.test(digits)) {
    return "Enter a phone number with 8 to 15 digits, optionally starting with +.";
  }
  return undefined;
}

export function passwordStrength(value: string): PasswordStrength {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (score >= 4) return "strong";
  if (score >= 3) return "fair";
  return "weak";
}

export function validatePassword(value: string): string | undefined {
  if (!value) return "Enter a password.";
  if (value.length < 8) return "Use at least 8 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return "Include at least one letter and one number.";
  }
  return undefined;
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return "Re-enter your password.";
  if (password !== confirm) return "Passwords do not match.";
  return undefined;
}

export function validateRequired(value: string, message: string): string | undefined {
  return value.trim() ? undefined : message;
}

/** Returns true when no field carries an error message. */
export function isClean<T extends string>(errors: FieldErrors<T>): boolean {
  return Object.values(errors).every((message) => !message);
}
