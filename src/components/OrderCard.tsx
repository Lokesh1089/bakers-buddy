import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Bike, Camera, ChevronDown, Clipboard, Info, MessageCircle, Pencil, Phone, Share, ShoppingBag, X } from 'lucide-react'
import type { Order, OrderStatus, Recipe } from '../types/database'
import { formatDeliveryTime, formatDisplayDate, formatWhatsAppReceipt } from '../lib/whatsappParser'
import { normalizeAmountInput } from '../lib/amount'
import { getNormalizedFulfillment } from '../lib/orderForm'
import { normalizeIndianPhone } from '../lib/phone'

interface Props {
  order: Order
  onViewDetails: (order: Order) => void
  onStatusChange: (order: Order) => void
  onMarkPaid: (order: Order, amount?: number) => void
  onEdit: (order: Order) => void
  onPhotos: (order: Order) => void
  businessName: string
  recipe: Recipe | null
  onRecipeInfo: (recipe: Recipe, orderWeight: string) => void
}

const statusStyles: Record<OrderStatus, string> = {
  Confirmed: 'border-amber-300 bg-amber-100 text-amber-800',
  Delivered: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  Cancelled: 'border-stone-300 bg-stone-200 text-stone-600',
}

export default function OrderCard({ order, onViewDetails, onStatusChange, onMarkPaid, onEdit, onPhotos, businessName, recipe, onRecipeInfo }: Props) {
  const [customerActionsOpen, setCustomerActionsOpen] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [notesExpanded, setNotesExpanded] = useState(false)
  const [notesOverflowing, setNotesOverflowing] = useState(false)
  const customerActionsHistoryRef = useRef(false)
  const paymentHistoryRef = useRef(false)
  const notesAreaRef = useRef<HTMLDivElement>(null)
  const notesTextRef = useRef<HTMLSpanElement>(null)
  const balance = Math.max(0, Number(order.total_amount) - Number(order.advance_paid))
  const phoneDigits = normalizeIndianPhone(order.customer_phone)
  const photoCount = order.reference_images.length + (order.final_image_url ? 1 : 0)
  const remainingAfterPayment = Math.max(0, balance - (Number(paymentAmount) || 0))
  const parsedPaymentAmount = Math.round(Number(paymentAmount) || 0)
  const paymentInvalid = parsedPaymentAmount <= 0 || parsedPaymentAmount > balance
  const fulfillment = getNormalizedFulfillment(order)

  useEffect(() => {
    if (notesExpanded) return

    const measureOverflow = () => {
      const area = notesAreaRef.current
      const element = notesTextRef.current
      if (!area || !element) return

      const style = window.getComputedStyle(element)
      const context = document.createElement('canvas').getContext('2d')
      if (!context) {
        setNotesOverflowing(element.scrollWidth > element.clientWidth)
        return
      }

      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const textWidth = context.measureText((element.textContent || '').replace(/\s+/g, ' ')).width
      const areaStyle = window.getComputedStyle(area)
      const padding = Number.parseFloat(areaStyle.paddingLeft) + Number.parseFloat(areaStyle.paddingRight)
      const availableWidth = area.clientWidth - padding - 20
      setNotesOverflowing(textWidth > availableWidth || element.scrollWidth > element.clientWidth)
    }

    measureOverflow()
    const observer = new ResizeObserver(measureOverflow)
    if (notesAreaRef.current) observer.observe(notesAreaRef.current)
    return () => observer.disconnect()
  }, [order.theme_notes, notesExpanded, notesOverflowing])

  useEffect(() => () => {
    if (customerActionsHistoryRef.current || paymentHistoryRef.current) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:nested-overlay-change', { detail: false }))
    }
  }, [])

  useEffect(() => {
    if (!customerActionsOpen && !paymentOpen) return
    const handlePopState = () => {
      customerActionsHistoryRef.current = false
      paymentHistoryRef.current = false
      setCustomerActionsOpen(false)
      setPaymentOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [customerActionsOpen, paymentOpen])

  const openCustomerActions = () => {
    if (customerActionsHistoryRef.current) return
    customerActionsHistoryRef.current = true
    window.history.pushState({ ...window.history.state, bakersBuddyCustomerActions: true }, '')
    setCustomerActionsOpen(true)
    window.dispatchEvent(new CustomEvent('bakersbuddy:nested-overlay-change', { detail: true }))
  }

  const closeCustomerActions = () => {
    setCustomerActionsOpen(false)
    if (customerActionsHistoryRef.current) {
      customerActionsHistoryRef.current = false
      window.history.back()
    }
  }

  const openPaymentSheet = () => {
    if (paymentHistoryRef.current) return
    paymentHistoryRef.current = true
    setPaymentAmount('')
    window.history.pushState({ ...window.history.state, bakersBuddyPayment: true }, '')
    setPaymentOpen(true)
    window.dispatchEvent(new CustomEvent('bakersbuddy:nested-overlay-change', { detail: true }))
  }

  const closePaymentSheet = () => {
    setPaymentOpen(false)
    if (paymentHistoryRef.current) {
      paymentHistoryRef.current = false
      window.history.back()
    }
  }

  const confirmPayment = () => {
    const amount = Math.round(Number(paymentAmount) || 0)
    if (amount <= 0 || amount > balance) return
    onMarkPaid(order, amount)
    closePaymentSheet()
  }

  const copyReceipt = async () => {
    const receipt = formatWhatsAppReceipt(order, businessName)
    let copied = false
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(receipt)
        copied = true
      }
    } catch {
      copied = false
    }

    if (!copied) {
      const textarea = document.createElement('textarea')
      textarea.value = receipt
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.top = '0'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      textarea.setSelectionRange(0, receipt.length)
      try {
        copied = document.execCommand('copy')
      } catch {
        copied = false
      } finally {
        textarea.remove()
      }
    }

    if (!copied) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: `Could not copy receipt for ${order.customer_name}` }))
      return false
    }

    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: `Receipt copied for ${order.customer_name}` }))
    return true
  }

  const sendOnWhatsApp = () => {
    const text = encodeURIComponent(formatWhatsAppReceipt(order, businessName))
    window.open(`https://wa.me/91${phoneDigits}?text=${text}`, '_blank', 'noopener,noreferrer')
  }

  const copyAndClose = async () => {
    if (await copyReceipt()) closeCustomerActions()
  }

  return <article className={`w-full min-w-0 space-y-2 overflow-hidden rounded-xl border bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${order.status === 'Delivered' ? 'border-emerald-300 bg-gradient-to-r from-emerald-50/60 to-white' : 'border-orange-100'} ${order.status === 'Cancelled' ? 'border-stone-200 opacity-70' : ''}`}>
    <div className="flex min-w-0 items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onViewDetails(order)} aria-label={`View full details for ${order.customer_name}`} className="block max-w-full truncate text-left text-sm font-semibold leading-5 text-gray-900 hover:text-orange-700">{order.customer_name}</button>
        <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] text-gray-500">
          <span>{formatDisplayDate(order.delivery_date)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDeliveryTime(order.delivery_time)}</span>
          {fulfillment === 'delivery' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex shrink-0 items-center" role="img" title="Delivery" aria-label="Delivery">
                <Bike size={16} color="#EA580C" aria-hidden="true" />
              </span>
            </>
          )}
          {fulfillment === 'pickup' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex shrink-0 items-center" role="img" title="Pickup" aria-label="Pickup">
                <ShoppingBag size={16} color="#15803D" aria-hidden="true" />
              </span>
            </>
          )}
        </div>
      </div>

      {order.status === 'Cancelled'
        ? <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${statusStyles.Cancelled}`}>Cancelled</span>
        : <button type="button" onClick={() => onStatusChange(order)} className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${statusStyles[order.status]}`} title={order.status === 'Confirmed' ? 'Mark delivered' : 'Restore to confirmed'}>{order.status === 'Delivered' ? 'Delivered ✓' : order.status}</button>}
    </div>

    <div className="flex w-full min-w-0 items-center gap-1 text-xs font-medium text-gray-700">
      <span className="min-w-0 flex-1 truncate">{order.weight} · {order.flavour} · {order.is_eggless ? 'Eggless' : 'Egg'}</span>
      {recipe && <button type="button" onClick={(event) => { event.stopPropagation(); onRecipeInfo(recipe, order.weight) }} aria-label={`View ${recipe.flavour_name} recipe`} title="View saved recipe" className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-orange-200 bg-orange-50 text-orange-800">
        <Info size={15} aria-hidden="true" />
      </button>}
    </div>

    {order.theme_notes?.trim() && <div ref={notesAreaRef} className="w-full min-w-0 rounded-lg bg-amber-50/70 px-2 py-1 text-[11px] font-medium leading-4 text-stone-700">
      {notesOverflowing
        ? <button type="button" onClick={(event) => { event.stopPropagation(); setNotesExpanded((expanded) => !expanded) }} aria-expanded={notesExpanded} aria-label={`${notesExpanded ? 'Collapse' : 'Expand'} notes for ${order.customer_name}`} className="flex w-full min-w-0 items-start gap-1 text-left">
            <span ref={notesTextRef} className={`block min-w-0 flex-1 ${notesExpanded ? 'whitespace-pre-wrap break-words' : 'truncate'}`}>{order.theme_notes}</span>
            <ChevronDown size={12} className={`mt-0.5 shrink-0 text-amber-700 transition-transform ${notesExpanded ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        : <span ref={notesTextRef} className="block truncate">{order.theme_notes}</span>}
    </div>}

    <div className="flex min-w-0 flex-nowrap items-center justify-between gap-1 border-t border-stone-100 pt-2">
      {order.status === 'Cancelled'
        ? <div className="min-w-0 flex-1 truncate text-xs font-medium text-stone-500">Cancelled · Advance ₹{Number(order.advance_paid).toLocaleString('en-IN')}</div>
        : <div className="min-w-0 flex-1">
            {balance > 0
              ? <div className="inline-flex max-w-full items-center overflow-hidden rounded-lg border border-rose-200 bg-rose-50"><button type="button" onClick={openPaymentSheet} className="whitespace-nowrap px-2 py-1.5 text-[11px] font-bold text-rose-900">Due ₹{balance.toLocaleString('en-IN')}</button><button type="button" onClick={openPaymentSheet} className="min-h-8 whitespace-nowrap bg-orange-600 px-2 text-[11px] font-bold text-white">+ Pay</button></div>
              : <span className="text-xs font-bold text-emerald-700">Paid</span>}
          </div>}

      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={openCustomerActions} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700" title="Customer contact options" aria-label={`Contact ${order.customer_name}`}><Share size={15} /></button>
        <button type="button" onClick={() => onPhotos(order)} className="inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-stone-200 bg-white px-1.5 text-[10px] font-semibold text-stone-700" aria-label={`Photos ${photoCount}`}><Camera size={13} /><span>{photoCount}</span></button>
        <button type="button" onClick={() => onEdit(order)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700" aria-label={`Edit ${order.customer_name}`} title="Edit order"><Pencil size={13} /></button>
      </div>
    </div>

    {paymentOpen && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-stone-950/50 sm:items-center" role="dialog" aria-modal="true" onClick={closePaymentSheet}>
      <div className="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] sm:rounded-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div><h2 className="text-base font-extrabold text-stone-900">Record Payment</h2><p className="mt-0.5 text-xs text-stone-500">{order.customer_name} · {order.weight} {order.flavour}</p></div>
          <button type="button" onClick={closePaymentSheet} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600" aria-label="Close payment"><X size={16} /></button>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-2 py-3 text-center"><p className="text-[10px] text-stone-500">Total</p><p className="mt-1 text-sm font-extrabold text-stone-900">₹{Number(order.total_amount).toLocaleString('en-IN')}</p></div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-2 py-3 text-center"><p className="text-[10px] text-stone-500">Paid So Far</p><p className="mt-1 text-sm font-extrabold text-emerald-700">₹{Number(order.advance_paid).toLocaleString('en-IN')}</p></div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 px-2 py-3 text-center"><p className="text-[10px] text-stone-500">Current Due</p><p className="mt-1 text-sm font-extrabold text-red-600">₹{balance.toLocaleString('en-IN')}</p></div>
        </div>
        <div className="mb-3">
          <label htmlFor={`payment-${order.id}`} className="text-xs font-bold text-stone-700">Amount Received Now (₹) <span className="text-red-600">*</span></label>
          <div className="mt-1 flex min-h-12 items-center gap-1 rounded-xl border-2 border-stone-200 px-1 focus-within:border-orange-400">
            <input id={`payment-${order.id}`} type="text" inputMode="numeric" placeholder="Enter amount" value={paymentAmount} onChange={(event) => {
              const value = normalizeAmountInput(event.target.value)
              setPaymentAmount(value && Number(value) > balance ? '' : value)
            }} className="no-spinner tap min-w-0 flex-1 border-0 px-2 text-base font-bold text-stone-900 outline-none" />
            <button type="button" onClick={() => setPaymentAmount(String(balance))} className="tap min-h-9 shrink-0 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-black text-white">Full Due</button>
          </div>
        </div>
        <div className="mb-3 flex items-center justify-between rounded-xl bg-stone-100 px-3 py-2.5 text-xs">
          <span className="text-stone-600">Remaining Balance After Payment:</span>
          <span className={`font-extrabold ${remainingAfterPayment === 0 ? 'text-emerald-700' : 'text-red-600'}`}>{remainingAfterPayment === 0 ? 'Paid in Full' : `Due ₹${remainingAfterPayment.toLocaleString('en-IN')}`}</span>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={closePaymentSheet} className="tap rounded-xl border border-stone-300 bg-white px-4 text-xs font-bold text-stone-700">Cancel</button>
          <button type="button" disabled={paymentInvalid} onClick={confirmPayment} className="tap rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Confirm</button>
        </div>
      </div>
    </div>}

    {customerActionsOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/50 p-4" role="dialog" aria-modal="true" onClick={closeCustomerActions}><div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.3)]" onClick={(event) => event.stopPropagation()}><div className="mb-4 flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-base font-extrabold text-stone-900">{order.customer_name}</h2><p className="mt-0.5 text-xs text-stone-500">+91 {phoneDigits}</p></div><button type="button" onClick={closeCustomerActions} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600" aria-label="Close customer actions"><X size={17} /></button></div><div className="space-y-2"><a href={`tel:${phoneDigits}`} className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 px-3.5 text-sm font-bold text-orange-800"><span className="inline-flex items-center gap-2.5"><Phone size={18} />Call Customer</span><span className="text-xs font-medium">{phoneDigits}</span></a><button type="button" onClick={sendOnWhatsApp} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-sm font-bold text-emerald-800"><span className="inline-flex items-center gap-2.5"><MessageCircle size={18} />Send Receipt on WhatsApp</span><ArrowUpRight size={16} /></button><button type="button" onClick={copyAndClose} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3.5 text-sm font-bold text-stone-900"><span className="inline-flex items-center gap-2.5"><Clipboard size={18} />Copy Receipt</span><span className="text-xs font-medium text-stone-500">Clipboard</span></button></div></div></div>}
  </article>
}
