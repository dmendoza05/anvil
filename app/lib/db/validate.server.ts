/** Tiny validators for data coming from forms or JSON before it hits the database. */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireString(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${field} is required.`);
  }
  if (value.length > max) {
    throw new ValidationError(`${field} must be at most ${max} characters.`);
  }
  return value.trim();
}

export function optionalString(value: unknown, field: string, max = 500): string | null {
  if (value === undefined || value === null || value === "") return null;
  return requireString(value, field, max);
}

export function optionalUrl(value: unknown, field: string): string | null {
  const text = optionalString(value, field, 2000);
  if (text === null) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new ValidationError(`${field} must be a valid URL.`);
  }
  // Only allow web links, so a stored value can't become a javascript: link.
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ValidationError(`${field} must start with http:// or https://.`);
  }
  return url.toString();
}

export function stringArray(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
    throw new ValidationError(`${field} must be a list of text values.`);
  }
  return value;
}
