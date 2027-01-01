/** A fresh session code, never show data or an account password. */
export function lockCodeError(code: string, repeated: string): string | null {
  if (!/^\d{4}$/.test(code)) return "Enter a four-digit code.";
  if (code !== repeated) return "The codes do not match.";
  return null;
}