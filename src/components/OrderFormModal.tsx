import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { X, ImagePlus, LoaderCircle } from 'lucide-react'
import type { Order, OrderInsert, OrderSource, DeliveryType, PaymentMethod, OrderStatus } from '../types/database'
import { normalizeAmountInput } from '../lib/amount'
import { getLocalDateString, to24HourTime } from '../lib/dateTime'
import { MAX_ORDER_REFERENCE_IMAGES } from '../lib/orderImageLimits'
import { normalizeIndianPhone } from '../lib/phone'
import { supabase } from '../lib/supabase'

interface Props { existingOrders: Order[]; order?: Order | null; onClose: () => void; onSave: (data: OrderInsert, files: File[]) => Promise<void> }
const presets = ['500 g', '1 kg', '1.5 kg', '2 kg']

export default function OrderFormModal({ existingOrders, order, onClose, onSave }: Props) {
  const initialTotalAmount = order?.total_amount ?? 0
  const initialAdvancePaid = order && order.advance_paid <= initialTotalAmount ? Math.max(0, order.advance_paid) : 0
  const [customWeight, setCustomWeight] = useState(false)
  const [timeCustomized, setTimeCustomized] = useState(Boolean(order?.delivery_time))
  const [saving, setSaving] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [filePreviewUrls, setFilePreviewUrls] = useState<string[]>([])
  const [savedReferencePreviews, setSavedReferencePreviews] = useState<{ path: string; url: string | null }[]>([])
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null)
  const cancelConfirmHistoryRef = useRef(false)
  const previewHistoryRef = useRef(false)
  const [totalAmountInput, setTotalAmountInput] = useState(initialTotalAmount ? String(initialTotalAmount) : '')
  const [advancePaidInput, setAdvancePaidInput] = useState(initialAdvancePaid ? String(initialAdvancePaid) : '')
  const customRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<OrderInsert>(() => ({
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
    status: order?.status || 'Confirmed',
    total_amount: initialTotalAmount,
    advance_paid: initialAdvancePaid,
    payment_method: order?.payment_method || 'UPI',
    reference_images: order?.reference_images || [],
    final_image_url: order?.final_image_url || null,
  }))

  const openImagePreview = (url: string, name: string) => {
    if (!previewHistoryRef.current) {
      previewHistoryRef.current = true
      window.history.pushState({ ...window.history.state, bakersBuddyOrderPhotoPreview: true }, '')
    }
    setPreviewImage({ url, name })
  }

  const closeImagePreview = () => {
    setPreviewImage(null)
    if (previewHistoryRef.current) {
      previewHistoryRef.current = false
      window.history.back()
    }
  }

  useEffect(() => {
    if (!previewImage) return
    const handlePopState = () => {
      previewHistoryRef.current = false
      setPreviewImage(null)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [previewImage])

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file))
    setFilePreviewUrls(urls)
    return () => urls.forEach((url) => URL.revokeObjectURL(url))
  }, [files])

  useEffect(() => {
    let active = true
    const paths = form.reference_images
    setPhotoError(null)
    setSavedReferencePreviews(paths.map((path) => ({ path, url: null })))
    if (!paths.length) return () => { active = false }

    const loadPreviews = async () => {
      try {
        const results = await Promise.all(paths.map(async (path) => {
          const { data, error } = await supabase.storage.from('cake-photos').createSignedUrl(path, 3600)
          return { path, url: data?.signedUrl ?? null, error: error?.message ?? null }
        }))
        if (!active) return
        setSavedReferencePreviews(results.map(({ path, url }) => ({ path, url })))
        const previewError = results.find((result) => result.error)?.error
        if (previewError) setPhotoError(`Could not load a saved reference photo: ${previewError}`)
      } catch (previewError) {
        if (!active) return
        setPhotoError(previewError instanceof Error ? previewError.message : 'Could not load saved reference photos.')
      }
    }
    void loadPreviews()
    return () => { active = false }
  }, [form.reference_images])

  useEffect(() => { if (order && !presets.includes(order.weight)) setCustomWeight(true) }, [order])

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (previewImage) closeImagePreview()
        else if (cancelConfirmOpen) closeCancelConfirmation()
        else onClose()
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose, cancelConfirmOpen, previewImage])

  const openCancelConfirmation = () => {
    if (cancelConfirmHistoryRef.current) return
    cancelConfirmHistoryRef.current = true
    window.history.pushState({ ...window.history.state, bakersBuddyCancelConfirmation: true }, '')
    setCancelConfirmOpen(true)
  }

  const closeCancelConfirmation = () => {
    setCancelConfirmOpen(false)
    if (cancelConfirmHistoryRef.current) {
      cancelConfirmHistoryRef.current = false
      window.history.back()
    }
  }

  useEffect(() => {
    if (!cancelConfirmOpen) return
    const handlePopState = () => {
      cancelConfirmHistoryRef.current = false
      setCancelConfirmOpen(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [cancelConfirmOpen])

  const cleanPhone = normalizeIndianPhone(form.customer_phone)
  const matchingCustomers = cleanPhone.length === 10
    ? existingOrders.filter((item) => normalizeIndianPhone(item.customer_phone) === cleanPhone && item.id !== order?.id)
    : []
  const repeatCustomer = matchingCustomers[0]
  const previousOrderCount = matchingCustomers.length
  const activeSlotCount = existingOrders.filter((item) =>
    item.id !== order?.id && item.delivery_date === form.delivery_date &&
    item.status === 'Confirmed'
  ).length

  useEffect(() => {
    if (repeatCustomer && !form.customer_name.trim()) {
      setForm((current) => ({ ...current, customer_name: repeatCustomer.customer_name }))
    }
  }, [repeatCustomer, form.customer_name])

  const choosePreset = (weight: string) => {
    setCustomWeight(weight === 'Custom')
    if (weight === 'Custom') setTimeout(() => customRef.current?.focus(), 0)
    else setForm((current) => ({ ...current, weight }))
  }

  const validateForm = (): boolean => {
    if (!form.customer_name.trim() || !form.customer_phone.trim() || !form.flavour.trim() ||
      !form.delivery_date || !form.delivery_time.trim() || !form.weight.trim() || form.total_amount <= 0) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: 'Please complete all mandatory fields' }))
      return false
    }
    if (form.advance_paid > form.total_amount) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: 'Advance paid cannot exceed the order total' }))
      return false
    }
    return true
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return
    setSaving(true)
    try {
      await onSave(form, files)
    } catch (error) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
        detail: error instanceof Error ? error.message : 'Unable to save order',
      }))
    } finally {
      setSaving(false)
    }
  }

  const changeStatus = async (status: OrderStatus) => {
    if (status !== 'Cancelled' && !validateForm()) return
    setSaving(true)
    try {
      await onSave({ ...form, status }, files)
    } catch (error) {
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
        detail: error instanceof Error ? error.message : 'Unable to update order status',
      }))
    } finally {
      setSaving(false)
    }
  }

  const confirmCancellation = () => {
    closeCancelConfirmation()
    void changeStatus('Cancelled')
  }

  const balance = Math.max(0, form.total_amount - form.advance_paid)
  const paidInFull = form.total_amount > 0 && form.advance_paid >= form.total_amount
  const referenceImageCount = form.reference_images.length + files.length
  const remainingReferenceSlots = Math.max(0, MAX_ORDER_REFERENCE_IMAGES - referenceImageCount)

  const selectReferencePhotos = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || [])
    event.target.value = ''
    if (!selectedFiles.length) return
    if (selectedFiles.length > remainingReferenceSlots) {
      setPhotoError(`You can add up to ${remainingReferenceSlots} more reference photo(s).`)
      setFiles((current) => [...current, ...selectedFiles.slice(0, remainingReferenceSlots)])
      return
    }
    setPhotoError(null)
    setFiles((current) => [...current, ...selectedFiles])
  }

  const removeSavedReference = (path: string) => {
    setForm((current) => ({ ...current, reference_images: current.reference_images.filter((item) => item !== path) }))
  }

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 sm:items-center" role="dialog" aria-modal="true" onClick={onClose}>
    <div className="flex max-h-[94dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl bg-white px-5 pt-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] sm:max-w-xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
      <div className="-mx-5 -mt-5 mb-4 flex shrink-0 items-center justify-between border-b border-stone-100 bg-white px-5 py-3">
        <h2 className="text-xl font-black">{order ? 'Edit Order' : 'New Order'}</h2>
        <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full border border-stone-200 bg-stone-100 text-stone-700" aria-label="Close form"><X size={20} /></button>
      </div>
      <form onSubmit={submit} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm font-bold">Customer name <span className="text-red-600">*</span><input required value={form.customer_name} onChange={(event) => setForm((current) => ({ ...current, customer_name: event.target.value }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3" /></label>
          <label className="text-sm font-bold">Phone <span className="text-red-600">*</span><input required pattern="[0-9]{10}" title="Enter a 10-digit phone number" inputMode="numeric" value={form.customer_phone} onChange={(event) => setForm((current) => ({ ...current, customer_phone: event.target.value }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3" /></label>
        </div>

        <div className="form-mobile-grid grid grid-cols-2 gap-3">
          <label className="text-sm font-bold">Order source<select value={form.order_source} onChange={(event) => setForm((current) => ({ ...current, order_source: event.target.value as OrderSource }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-2"><option>WhatsApp</option><option>Instagram</option><option>Call</option><option>Swiggy/Zomato</option></select></label>
          <label className="text-sm font-bold">Flavour <span className="text-red-600">*</span><input required value={form.flavour} onChange={(event) => setForm((current) => ({ ...current, flavour: event.target.value }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3" placeholder="Chocolate" /></label>
        </div>

        <fieldset><legend className="mb-2 text-sm font-bold">Cake weight <span className="text-red-600">*</span></legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{[...presets, 'Custom'].map((weight) => <button type="button" key={weight} onClick={() => choosePreset(weight)} className={`tap rounded-xl border-2 px-2 text-sm font-bold ${weight === 'Custom' ? (customWeight ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-stone-200') : (form.weight === weight ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-stone-200')}`}>{weight}</button>)}</div>
          {customWeight && <input ref={customRef} required value={form.weight} onChange={(event) => setForm((current) => ({ ...current, weight: event.target.value }))} placeholder="e.g., 750 g, 2.5 kg, 6 Cupcakes" className="tap mt-2 w-full rounded-xl border-2 border-orange-300 px-3" />}
        </fieldset>

        <button type="button" onClick={() => setForm((current) => ({ ...current, is_eggless: !current.is_eggless }))} className={`tap w-full rounded-xl border-2 px-4 text-left font-bold ${form.is_eggless ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-stone-200'}`}>Eggless: {form.is_eggless ? 'Yes' : 'No'}</button>
        <label className="block text-sm font-bold">Design / theme notes<textarea value={form.theme_notes} onChange={(event) => setForm((current) => ({ ...current, theme_notes: event.target.value }))} rows={3} className="mt-1 w-full rounded-xl border-2 border-stone-200 p-3" /></label>

        <div className="rounded-xl border border-orange-200 bg-orange-50 p-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-stone-800">Delivery Date &amp; Time <span className="text-red-600">*</span></span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input required aria-label="Delivery date" type="date" value={form.delivery_date} onChange={(event) => setForm((current) => ({ ...current, delivery_date: event.target.value, delivery_time: timeCustomized ? current.delivery_time : '17:00' }))} className="tap w-full rounded-xl border border-stone-200 bg-white px-2" />
            <input required aria-label="Delivery time" type="time" value={form.delivery_time} onChange={(event) => { setTimeCustomized(true); setForm((current) => ({ ...current, delivery_time: event.target.value })) }} className="tap w-full rounded-xl border border-stone-200 bg-white px-2" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-bold">Mode<select value={form.delivery_type} onChange={(event) => setForm((current) => ({ ...current, delivery_type: event.target.value as DeliveryType }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-2"><option>Pickup</option><option>Delivery</option></select></label>
          <label className="text-sm font-bold">Payment<select value={form.payment_method} onChange={(event) => setForm((current) => ({ ...current, payment_method: event.target.value as PaymentMethod }))} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-2"><option>UPI</option><option>Cash</option></select></label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-bold">Total ₹ <span className="text-red-600">*</span><input required type="text" inputMode="numeric" placeholder="Enter total" value={totalAmountInput} onChange={(event) => { const input = normalizeAmountInput(event.target.value); const value = Number(input) || 0; setTotalAmountInput(input); if (form.advance_paid > value) setAdvancePaidInput(''); setForm((current) => ({ ...current, total_amount: value, advance_paid: current.advance_paid > value ? 0 : current.advance_paid })) }} className="no-spinner tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3" /></label>
          <label className="text-sm font-bold">Advance paid ₹<input type="text" inputMode="numeric" placeholder="Enter advance" value={advancePaidInput} onChange={(event) => { const input = normalizeAmountInput(event.target.value); const value = Number(input) || 0; if (value > form.total_amount) { setAdvancePaidInput(''); setForm((current) => ({ ...current, advance_paid: 0 })); return } setAdvancePaidInput(input); setForm((current) => ({ ...current, advance_paid: value })) }} className="no-spinner tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3" /></label>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-orange-50 px-3 py-2 text-sm"><span className="font-bold text-stone-700">{paidInFull ? 'Paid in Full' : `Balance Due: ₹${balance.toLocaleString('en-IN')}`}</span>{form.total_amount > 0 && !paidInFull && <button type="button" onClick={() => { setAdvancePaidInput(String(form.total_amount)); setForm((current) => ({ ...current, advance_paid: current.total_amount })) }} className="min-h-8 shrink-0 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white">Full Paid</button>}</div>

        <div className="flex items-center justify-between gap-2 text-sm font-bold text-stone-800">
          <span>Reference photos</span>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${referenceImageCount === 0 ? 'bg-stone-100 text-stone-500' : remainingReferenceSlots === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>
            {referenceImageCount === 0
              ? 'Optional'
              : remainingReferenceSlots === 0
                ? `${referenceImageCount} added`
                : `${referenceImageCount} added · ${remainingReferenceSlots} left`}
          </span>
        </div>
        <label className={`flex tap items-center justify-center gap-2 rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 font-bold text-orange-800 ${remainingReferenceSlots === 0 ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
          <ImagePlus />{remainingReferenceSlots === 0 ? 'Reference photo limit reached' : 'Add reference photos'}
          <input type="file" accept="image/*" multiple disabled={remainingReferenceSlots === 0} className="hidden" onChange={selectReferencePhotos} />
        </label>
        {photoError && <p role="alert" className="text-sm font-semibold text-red-700">{photoError}</p>}
        {referenceImageCount > 0 && <div className="grid grid-cols-3 gap-2">
          {savedReferencePreviews.map((image, index) => <div key={image.path} className="relative min-w-0">
            {image.url
              ? <button type="button" onClick={() => { if (image.url) openImagePreview(image.url, `Reference photo ${index + 1}`) }} className="block w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                <img src={image.url} alt={`Saved reference ${index + 1}`} className="aspect-square w-full object-cover" />
              </button>
              : <div className="grid aspect-square place-items-center rounded-xl border border-stone-200 bg-stone-100 px-1 text-center text-[10px] font-semibold text-stone-500">Preview unavailable</div>}
            <button type="button" onClick={() => removeSavedReference(image.path)} aria-label={`Delete saved reference photo ${index + 1}`} title="Delete photo" className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-red-600 text-white shadow"><X size={14} /></button>
          </div>)}
          {files.map((file, index) => <div key={`${file.name}-${index}`} className="relative min-w-0">
            {filePreviewUrls[index]
              ? <button type="button" onClick={() => openImagePreview(filePreviewUrls[index], file.name)} className="block w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                <img src={filePreviewUrls[index]} alt={`Selected ${file.name}`} className="aspect-square w-full object-cover" />
              </button>
              : <div className="grid aspect-square place-items-center rounded-xl border border-stone-200 bg-stone-100 px-1 text-center text-[10px] font-semibold text-stone-500">{file.name}</div>}
            <button type="button" onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))} aria-label={`Delete selected photo ${index + 1}`} title="Delete photo" className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-red-600 text-white shadow"><X size={14} /></button>
          </div>)}
        </div>}
        {files.length > 0 && <p className="text-xs font-semibold text-stone-500">Tap a photo to view it. Use the X to remove it.</p>}

        <button type="submit" disabled={saving} className="tap flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 font-black text-white disabled:opacity-60">{saving ? <LoaderCircle className="animate-spin" /> : (order ? 'Save changes' : 'Create order')}</button>

        {previousOrderCount > 0 && <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">⭐ Repeat Customer ({previousOrderCount} previous {previousOrderCount === 1 ? 'order' : 'orders'})</div>}
        {form.delivery_date && <div className={`rounded-xl px-3 py-2 text-sm font-semibold ${activeSlotCount >= 4 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-600'}`}>📅 {activeSlotCount} active {activeSlotCount === 1 ? 'order' : 'orders'} scheduled for {form.delivery_date}</div>}
        {order && form.status !== 'Cancelled' && <button type="button" onClick={openCancelConfirmation} className="tap w-full rounded-xl border-2 border-red-300 bg-red-50 px-4 font-bold text-red-700">Cancel Order</button>}
        {order && form.status === 'Cancelled' && <button type="button" onClick={() => void changeStatus('Confirmed')} className="tap w-full rounded-xl border-2 border-blue-200 bg-blue-50 px-4 font-bold text-blue-700">Restore to Confirmed</button>}        <button type="button" onClick={onClose} className="tap w-full rounded-xl border border-stone-300 bg-white px-4 font-bold text-stone-700">Close</button>      </form>
    </div>
    {previewImage && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-950/85 p-3" role="dialog" aria-modal="true" aria-label="Reference photo preview" onClick={closeImagePreview}>
        <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col items-center gap-3" onClick={(event) => event.stopPropagation()}>
          <div className="flex w-full items-center justify-between gap-3 text-white">
            <p className="min-w-0 truncate text-sm font-bold">{previewImage.name}</p>
            <button type="button" onClick={closeImagePreview} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15" aria-label="Close image preview"><X size={20} /></button>
          </div>
          <img src={previewImage.url} alt={previewImage.name} className="max-h-[82dvh] max-w-full rounded-xl object-contain" />
        </div>
    </div>}
    {cancelConfirmOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-stone-950/55 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="cancel-order-title" onClick={closeCancelConfirmation}>
        <div className="w-full max-w-sm rounded-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] shadow-2xl" onClick={(event) => event.stopPropagation()}>
          <h2 id="cancel-order-title" className="text-lg font-black text-stone-900">Cancel {order?.customer_name}&apos;s order?</h2>
          <p className="mt-2 text-sm text-stone-600">This order will be removed from Today, Upcoming, and Unpaid.</p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={closeCancelConfirmation} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700">Keep order</button>
            <button type="button" disabled={saving} onClick={confirmCancellation} className="tap rounded-xl bg-red-600 px-3 font-bold text-white disabled:opacity-60">Cancel order</button>
          </div>
        </div>
    </div>}
  </div>
}
