/**
 * Capitalizes the first character of a trimmed string while keeping the rest unchanged.
 */
export function capitalizeFirstLetter(value: string | null | undefined): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Capitalizes the first non-whitespace character in an interactive input string,
 * preserving any leading whitespace and remaining characters while the user types.
 */
export function capitalizeLeadingLetter(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/^(\s*)(\S)/, (_, ws: string, ch: string) => `${ws}${ch.toUpperCase()}`);
}

/**
 * Updates an <input> element's value in-place with its first non-space letter capitalized,
 * preserving the user's cursor selection.
 */
export function formatCapitalizedInputEvent(event: Event): string {
  const input = event.target as HTMLInputElement | null;
  if (!input) return '';
  const start = input.selectionStart;
  const end = input.selectionEnd;
  const formatted = capitalizeLeadingLetter(input.value);
  if (formatted !== input.value) {
    input.value = formatted;
    if (start !== null && end !== null) {
      input.setSelectionRange(start, end);
    }
  }
  return formatted;
}
