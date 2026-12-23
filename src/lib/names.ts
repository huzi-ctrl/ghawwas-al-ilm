// Names players choose for themselves (a group, a nickname, a seat in a Halaqa), as others see them.

/**
 * A chosen name: printable, single-spaced, 1 to `max` characters; "" when unusable. Invisible
 * characters that can turn the text around it back to front are taken out.
 */
export function cleanName(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}
