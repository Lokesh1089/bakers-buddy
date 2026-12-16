import type { Order } from '../types/database'

export function formatWhatsAppReceipt(order: Order, businessName: string): string {
  const balance = Math.max(0, Number(order.total_amount) - Number(order.advance_paid))
  const bakeryName = businessName.trim()
  const header = bakeryName ? `*${bakeryName} Order Confirmation*` : '*Order Confirmation*'
  const lines = [
    header,
    '',
    `Hi ${order.customer_name}!`,
    `*Cake:* ${order.weight} ${order.flavour}`,
    `*Eggless:* ${order.is_eggless ? 'Yes' : 'No'}`,
  ]

  if (order.theme_notes.trim()) lines.push(`*Design/Notes:* ${order.theme_notes.trim()}`)

  const deliveryTime = order.delivery_time.trim()
    ? ` at ${formatDeliveryTime(order.delivery_time)}`
    : ''

  lines.push(
    `*Delivery:* ${formatDisplayDate(order.delivery_date)}${deliveryTime}`,
    `*Mode:* ${order.delivery_type}`,
    `*Total:* ₹${Number(order.total_amount).toLocaleString('en-IN')}`,
    `*Advance Paid:* ₹${Number(order.advance_paid).toLocaleString('en-IN')}`,
    `*Balance Due:* ₹${balance.toLocaleString('en-IN')}`,
  )

  return lines.join('\n')
}

export function formatDeliveryTime(value: string): string {
  const trimmed = value.trim()
  const match24 = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (match24) {
    let hour = Number(match24[1])
    const minute = match24[2]
    const meridiem = hour >= 12 ? 'PM' : 'AM'
    if (hour === 0) hour = 12
    else if (hour > 12) hour -= 12
    return `${hour}:${minute} ${meridiem}`
  }
  const match12 = trimmed.match(/^([0]?\d|1[0-2])(?:[:.]([0-5]\d))?\s*(AM|PM)$/i)
  if (!match12) return trimmed || 'No time'
  return `${Number(match12[1])}:${match12[2] || '00'} ${match12[3].toUpperCase()}`
}

export function formatDisplayDate(dateValue: string): string {
  if (!dateValue) return '—'
  const date = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateValue
  const day = String(date.getDate()).padStart(2, '0')
  const month = date.toLocaleString('en-IN', { month: 'short' })
  return `${day}-${month}-${date.getFullYear()}`
}
