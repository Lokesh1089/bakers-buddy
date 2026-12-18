/** Strips formatting and an Indian +91 country-code prefix when followed by 10 digits. */
export function cleanPhoneDigits(value: string): string {
  return value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
}

/** Normalizes a phone input to the trailing 10-digit local number. */
export function normalizeIndianPhone(value: string): string {
  return cleanPhoneDigits(value).slice(-10)
}
