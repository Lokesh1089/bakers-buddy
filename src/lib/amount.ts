export function normalizeAmountInput(value: string): string {
  const digits = value.replace(/[^0-9]/g, '')
  return digits.replace(/^0+(?=\d)/, '')
}
