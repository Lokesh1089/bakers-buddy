import { useEffect } from 'react'
import { Bike, Camera, Pencil, ShoppingBag, X } from 'lucide-react'
import type { Order, OrderStatus } from '../types/database'
import { getNormalizedFulfillment } from '../lib/orderForm'
import { normalizeIndianPhone } from '../lib/phone'
import { formatDeliveryTime, formatDisplayDate } from '../lib/whatsappParser'

interface Props {
  order: Order
  onClose: () => void
  onEdit: (order: Order) => void
  onPhotos: (order: Order) => void
}

const statusStyles: Record<OrderStatus, string> = {
  Confirmed: 'border-amber-300 bg-amber-100 text-amber-800',
  Delivered: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  Cancelled: 'border-stone-300 bg-stone-200 text-stone-600',
}

export default function OrderDetailsModal({ order, onClose, onEdit, onPhotos }: Props) {
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])

  const totalAmount = Number(order.total_amount) || 0
  const advancePaid = Number(order.advance_paid) || 0
  const balance = Math.max(0, totalAmount - advancePaid)
  const phoneDigits = normalizeIndianPhone(order.customer_phone || '')
  const fulfillment = getNormalizedFulfillment(order)
  const deliveryAddress = (order.delivery_address ?? '').trim()
  const referenceCount = Array.isArray(order.reference_images) ? order.reference_images.length : 0
  const photoCount = referenceCount + (order.final_image_url ? 1 : 0)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-title"
      onClick={onClose}
    >
      <div
        className="safe-bottom max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wide text-orange-600">Order Details</p>
            <h2 id="order-details-title" className="mt-0.5 break-words text-xl font-black text-stone-900">
              {order.customer_name || 'Customer'}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-stone-500">
              {phoneDigits ? `+91 ${phoneDigits}` : order.customer_phone || 'No phone'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusStyles[order.status] ?? statusStyles.Confirmed}`}>
              {order.status}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-full bg-stone-100 text-stone-600"
              aria-label="Close order details"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <section className="rounded-xl bg-stone-50 p-3">
            <h3 className="mb-2 text-xs font-black uppercase tracking-wide text-stone-600">Cake &amp; Source</h3>
            <p className="font-bold text-stone-900">
              {order.weight || '—'} · {order.flavour || '—'} · {order.is_eggless ? 'Eggless' : 'Egg'}
            </p>
            <p className="mt-1 text-xs text-stone-600">Source: {order.order_source || '—'}</p>
            {order.theme_notes?.trim() && (
              <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-amber-50/80 px-2.5 py-2 text-xs font-medium text-stone-700">
                {order.theme_notes}
              </p>
            )}
          </section>

          <section className="rounded-xl bg-stone-50 p-3">
            <h3 className="mb-2 text-xs font-black uppercase tracking-wide text-stone-600">Schedule &amp; Fulfillment</h3>
            <div className="flex flex-wrap items-center gap-2 font-semibold text-stone-900">
              <span>{formatDisplayDate(order.delivery_date)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatDeliveryTime(order.delivery_time)}</span>
              {fulfillment === 'delivery' && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C]">
                  <Bike size={15} aria-hidden="true" />
                  Delivery
                </span>
              )}
              {fulfillment === 'pickup' && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D]">
                  <ShoppingBag size={15} aria-hidden="true" />
                  Pickup
                </span>
              )}
            </div>
            {(fulfillment === 'delivery' || deliveryAddress) && (
              <p className="mt-2 whitespace-pre-wrap break-words text-xs text-stone-700">
                <span className="font-bold text-stone-900">Delivery address:</span>{' '}
                {deliveryAddress || 'Not provided'}
              </p>
            )}
          </section>

          <section className="rounded-xl bg-stone-50 p-3">
            <h3 className="mb-2 text-xs font-black uppercase tracking-wide text-stone-600">
              Payment ({order.payment_method || 'UPI'})
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white p-2">
                <p className="text-[10px] text-stone-500">Total</p>
                <p className="mt-0.5 text-sm font-extrabold text-stone-900">₹{totalAmount.toLocaleString('en-IN')}</p>
              </div>
              <div className="rounded-lg bg-white p-2">
                <p className="text-[10px] text-stone-500">Advance</p>
                <p className="mt-0.5 text-sm font-extrabold text-emerald-700">₹{advancePaid.toLocaleString('en-IN')}</p>
              </div>
              <div className="rounded-lg bg-white p-2">
                <p className="text-[10px] text-stone-500">Balance</p>
                <p className={`mt-0.5 text-sm font-extrabold ${balance > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                  {balance > 0 ? `₹${balance.toLocaleString('en-IN')}` : 'Paid'}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onPhotos(order)}
              className="tap inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold text-stone-800"
            >
              <Camera size={15} />
              Photos ({photoCount})
            </button>
            <button
              type="button"
              onClick={() => onEdit(order)}
              className="tap inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-3 text-xs font-bold text-white"
            >
              <Pencil size={15} />
              Edit Order
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
