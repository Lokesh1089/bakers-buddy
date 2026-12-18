/** Returns the local calendar date formatted as YYYY-MM-DD. */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Parses a 24-hour or 12-hour time string into hours (0-23) and minutes (0-59), or null if invalid. */
export function parseTimeParts(value: string): { hours: number; minutes: number } | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const match24 = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (match24) {
    return { hours: Number(match24[1]), minutes: Number(match24[2]) }
  }

  const match12 = trimmed.match(/^(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*(AM|PM)$/i)
  if (!match12) return null

  let hours = Number(match12[1])
  const minutes = Number(match12[2] || '00')
  const meridiem = match12[3].toUpperCase()
  if (meridiem === 'PM' && hours !== 12) hours += 12
  if (meridiem === 'AM' && hours === 12) hours = 0
  return { hours, minutes }
}

/** Normalizes a time string into zero-padded 24-hour HH:mm format. */
export function to24HourTime(value: string, fallback = '17:00'): string {
  const parts = parseTimeParts(value)
  if (!parts) return fallback
  return `${String(parts.hours).padStart(2, '0')}:${String(parts.minutes).padStart(2, '0')}`
}

/** Converts a delivery time string to minutes since midnight for chronological sorting. */
export function parseDeliveryTimeMinutes(value: string): number {
  const parts = parseTimeParts(value)
  if (!parts) return Number.MAX_SAFE_INTEGER
  return parts.hours * 60 + parts.minutes
}
