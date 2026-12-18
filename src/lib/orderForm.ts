import type { Order, OrderInsert } from '../types/database'
import { getLocalDateString, to24HourTime } from './dateTime'
import { normalizeIndianPhone } from './phone'

export type FulfillmentMode = 'delivery' | 'pickup' | null

type FulfillmentOrderFields = {
  delivery_type?: unknown
  fulfillmentType?: unknown
  deliveryMode?: unknown
  orderType?: unknown
}

/** Resolves fulfillment mode from legacy or current order fields normalized to lowercase. */
export function getNormalizedFulfillment(order: FulfillmentOrderFields): FulfillmentMode {
  const raw = order.delivery_type ?? order.fulfillmentType ?? order.deliveryMode ?? order.orderType
  if (typeof raw !== 'string') return null
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'delivery') return 'delivery'
  if (normalized === 'pickup') return 'pickup'
  return null
}

/** Builds an editable form snapshot from an existing order or defaults for a new order. */
export function buildOrderFormState(order?: Order | null): OrderInsert {
  const initialTotalAmount = order?.total_amount ?? 0
  const initialAdvancePaid = order && order.advance_paid <= initialTotalAmount ? Math.max(0, order.advance_paid) : 0
  return {
    customer_name: order?.customer_name || '',
    customer_phone: order?.customer_phone || '',
    order_source: order?.order_source || 'WhatsApp',
    flavour: order?.flavour || '',
    weight: order?.weight || '1 kg',
    is_eggless: order?.is_eggless || false,
    theme_notes: order?.theme_notes || '',
    delivery_date: order?.delivery_date || getLocalDateString(),
    delivery_time: order ? to24HourTime(order.delivery_time) : '17:00',
    delivery_type: order?.delivery_type || 'Pickup',
    delivery_address: order?.delivery_address || '',
    status: order?.status || 'Confirmed',
    total_amount: initialTotalAmount,
    advance_paid: initialAdvancePaid,
    payment_method: order?.payment_method || 'UPI',
    reference_images: order?.reference_images || [],
    final_image_url: order?.final_image_url || null,
  }
}

/** Returns null if all required order fields are valid, or an error message describing the first gap. */
export function getOrderValidationError(form: OrderInsert): string | null {
  if (!form.customer_name.trim()) return 'Customer name is required'
  if (normalizeIndianPhone(form.customer_phone).length !== 10) return 'Enter a valid 10-digit phone number'
  if (!form.flavour.trim()) return 'Flavour is required'
  if (!form.weight.trim()) return 'Cake weight is required'
  if (!form.delivery_date || !form.delivery_time.trim()) return 'Delivery date and time are required'
  if (getNormalizedFulfillment(form) === 'delivery' && !(form.delivery_address ?? '').trim()) {
    return 'Delivery address is required for delivery orders'
  }
  if (form.total_amount <= 0) return 'Order total must be greater than ₹0'
  if (form.advance_paid > form.total_amount) return 'Advance paid cannot exceed the order total'
  return null
}

/** Compares the current form state and queued files against the initial order snapshot. */
export function hasOrderFormChanges(initial: OrderInsert, current: OrderInsert, files: File[]): boolean {
  if (files.length > 0) return true
  if (initial.customer_name.trim() !== current.customer_name.trim()) return true
  if (initial.customer_phone.trim() !== current.customer_phone.trim()) return true
  if (initial.order_source !== current.order_source) return true
  if (initial.flavour.trim() !== current.flavour.trim()) return true
  if (initial.weight.trim() !== current.weight.trim()) return true
  if (initial.is_eggless !== current.is_eggless) return true
  if (initial.theme_notes.trim() !== current.theme_notes.trim()) return true
  if (initial.delivery_date !== current.delivery_date) return true
  if (initial.delivery_time !== current.delivery_time) return true
  if (initial.delivery_type !== current.delivery_type) return true
  if ((initial.delivery_address ?? '').trim() !== (current.delivery_address ?? '').trim()) return true
  if (initial.total_amount !== current.total_amount) return true
  if (initial.advance_paid !== current.advance_paid) return true
  if (initial.payment_method !== current.payment_method) return true
  if (initial.reference_images.length !== current.reference_images.length) return true
  return initial.reference_images.some((path, index) => path !== current.reference_images[index])
}
