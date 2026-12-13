/** Joins class names, skipping falsy values. */
export function cx(...parts: (string | false | null | undefined | 0)[]) {
  return parts.filter(Boolean).join(' ');
}
