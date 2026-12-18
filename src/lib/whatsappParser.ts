import type { Order } from '../types/database'
import { parseTimeParts } from './dateTime'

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
  const parts = parseTimeParts(trimmed)
  if (!parts) return trimmed || 'No time'
  const meridiem = parts.hours >= 12 ? 'PM' : 'AM'
  const displayHour = parts.hours === 0 ? 12 : parts.hours > 12 ? parts.hours - 12 : parts.hours
  return `${displayHour}:${String(parts.minutes).padStart(2, '0')} ${meridiem}`
}

export function formatDisplayDate(dateValue: string): string {
  if (!dateValue) return '—'
  const date = new Date(`${dateValue}T00:00:00`)
  if (Number.isNaN(date.getTime())) return dateValue
  const day = String(date.getDate()).padStart(2, '0')
  const month = date.toLocaleString('en-IN', { month: 'short' })
  return `${day}-${month}-${date.getFullYear()}`
}
