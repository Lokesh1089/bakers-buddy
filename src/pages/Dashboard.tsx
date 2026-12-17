import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Plus, LogOut, AlertCircle } from 'lucide-react'
import type { Order, OrderInsert, OrderStatus } from '../types/database'
import { supabase } from '../lib/supabase'
import { compressImage, storageImageName } from '../lib/imageCompress'
import OrderCard from '../components/OrderCard'
import OrderFormModal from '../components/OrderFormModal'
import PhotoCompareModal from '../components/PhotoCompareModal'

type Filter = 'Today' | 'Upcoming' | 'Unpaid' | 'All'
interface Props { onSignOut: () => void }

function ensureAppGuard() {
  if (window.history.state?.appGuard === true) return
  window.history.pushState({ appGuard: true }, '', window.location.href)
}

export default function Dashboard({ onSignOut }: Props) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('Today')
  const [formOrder, setFormOrder] = useState<Order | null | undefined>(undefined)
  const [photoOrder, setPhotoOrder] = useState<Order | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [undoStatus, setUndoStatus] = useState<{ orderId: string; previousStatus: OrderStatus; customerName: string } | null>(null)
  const [undoPaid, setUndoPaid] = useState<{ orderId: string; previousAdvancePaid: number; customerName: string } | null>(null)
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false)
  const [businessName] = useState(sessionStorage.getItem('bakersbuddy-shop-name')?.trim() || 'My Cake Studio')

  const overlayHistoryRef = useRef(false)
  const rootGuardPushedRef = useRef(false)
  const formOrderRef = useRef(formOrder)
  const photoOrderRef = useRef(photoOrder)
  const exitConfirmOpenRef = useRef(exitConfirmOpen)
  const nestedOverlayOpenRef = useRef(false)
  const toastTimeoutRef = useRef<number | undefined>(undefined)

  formOrderRef.current = formOrder
  photoOrderRef.current = photoOrder
  exitConfirmOpenRef.current = exitConfirmOpen

  const openOverlay = () => {
    if (overlayHistoryRef.current) return
    overlayHistoryRef.current = true
    window.history.pushState({ ...window.history.state, bakersBuddyOverlay: true }, '')
  }

  const requestExitConfirmation = () => {
    exitConfirmOpenRef.current = true
    setExitConfirmOpen(true)
  }

  const closeExitConfirmation = () => {
    exitConfirmOpenRef.current = false
    setExitConfirmOpen(false)
  }

  const confirmExit = () => {
    closeExitConfirmation()
    onSignOut()
  }

  useLayoutEffect(() => {
    if (!rootGuardPushedRef.current) {
      window.history.pushState({ appGuard: true }, '', window.location.href)
      rootGuardPushedRef.current = true
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as Record<string, unknown> | null
      const hasDashboardOverlay = formOrderRef.current !== undefined || photoOrderRef.current !== null

      if (state?.bakersBuddyOverlay === true && hasDashboardOverlay) return
      if (hasDashboardOverlay) {
        ensureAppGuard()
        overlayHistoryRef.current = false
        formOrderRef.current = undefined
        photoOrderRef.current = null
        setFormOrder(undefined)
        setPhotoOrder(null)
        return
      }
      if (nestedOverlayOpenRef.current) {
        ensureAppGuard()
        nestedOverlayOpenRef.current = false
        return
      }

      window.history.pushState({ appGuard: true }, '', window.location.href)
      if (exitConfirmOpenRef.current) {
        closeExitConfirmation()
        return
      }
      exitConfirmOpenRef.current = true
      setExitConfirmOpen(true)
    }
    const handleNestedOverlayChange = (event: Event) => {
      nestedOverlayOpenRef.current = (event as CustomEvent<boolean>).detail
    }
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('bakersbuddy:nested-overlay-change', handleNestedOverlayChange)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('bakersbuddy:nested-overlay-change', handleNestedOverlayChange)
    }
  }, [])

  const closeOverlay = () => {
    setFormOrder(undefined)
    setPhotoOrder(null)
    if (overlayHistoryRef.current) {
      overlayHistoryRef.current = false
      window.history.back()
    }
  }

  const openForm = (order: Order | null) => {
    setPhotoOrder(null)
    setFormOrder(order)
    openOverlay()
  }

  const openPhotos = (order: Order) => {
    setFormOrder(undefined)
    setPhotoOrder(order)
    openOverlay()
  }

  const load = async () => {
    setLoading(true)
    setError(null)
    const { data, error: loadError } = await supabase.from('orders').select('*').order('delivery_date', { ascending: true })
    if (loadError) setError(loadError.message)
    else setOrders((data || []) as Order[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])
  useEffect(() => {
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail
      setToast(detail)
      if (toastTimeoutRef.current !== undefined) window.clearTimeout(toastTimeoutRef.current)
      toastTimeoutRef.current = window.setTimeout(() => setToast(null), 4000)
    }
    window.addEventListener('bakersbuddy:toast', listener)
    return () => {
      window.removeEventListener('bakersbuddy:toast', listener)
      if (toastTimeoutRef.current !== undefined) window.clearTimeout(toastTimeoutRef.current)
    }
  }, [])
  useEffect(() => {
    const welcome = sessionStorage.getItem('bakersbuddy-welcome')
    if (!welcome) return
    setToast(welcome)
    const timeout = window.setTimeout(() => {
      setToast((current) => current === welcome ? null : current)
      if (sessionStorage.getItem('bakersbuddy-welcome') === welcome) {
        sessionStorage.removeItem('bakersbuddy-welcome')
      }
    }, 3000)
    return () => window.clearTimeout(timeout)
  }, [])

  const today = new Date().toISOString().slice(0, 10)
  const clean = (value: string) => value.replace(/[^0-9]/g, '').replace(/^91(?=\d{10}$)/, '')

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const phoneQuery = clean(search)

    return orders
      .filter((order) => {
        const matches = !query || (phoneQuery.length > 0 && clean(order.customer_phone).includes(phoneQuery)) ||
          order.customer_name.toLowerCase().includes(query) || order.flavour.toLowerCase().includes(query)

        if (!matches) return false
        if (query) return true
        if (filter === 'Today') return order.status !== 'Cancelled' && order.delivery_date === today
        if (filter === 'Upcoming') return order.status !== 'Cancelled' && order.delivery_date > today
        if (filter === 'Unpaid') return order.status !== 'Cancelled' && Number(order.total_amount) > Number(order.advance_paid)
        return true
      })
      .sort((a, b) => {
        if (query) return a.delivery_date.localeCompare(b.delivery_date) || parseDeliveryTime(a.delivery_time) - parseDeliveryTime(b.delivery_time)
        if (filter === 'Today' || filter === 'Upcoming') {
          const dateDiff = a.delivery_date.localeCompare(b.delivery_date)
          if (dateDiff !== 0) return dateDiff
          const timeDiff = parseDeliveryTime(a.delivery_time) - parseDeliveryTime(b.delivery_time)
          return timeDiff
        }
        return 0
      })
  }, [orders, search, filter, today])

  const todayCount = orders.filter((order) => order.status !== 'Cancelled' && order.delivery_date === today).length
  const undeliveredTodayCount = orders.filter((order) => order.status === 'Confirmed' && order.delivery_date === today).length
  const upcomingCount = orders.filter((order) => order.status !== 'Cancelled' && order.delivery_date > today).length
  const unpaidCount = orders.filter((order) => order.status !== 'Cancelled' && Number(order.total_amount) > Number(order.advance_paid)).length

  const statusChange = async (order: Order) => {
    if (order.status === 'Cancelled') return
    const previousStatus = order.status
    const status: OrderStatus = order.status === 'Confirmed' ? 'Delivered' : 'Confirmed'

    const { error: updateError } = await supabase.from('orders').update({ status }).eq('id', order.id)
    if (updateError) {
      setError(updateError.message)
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: updateError.message }))
      return
    }
    setUndoStatus({ orderId: order.id, previousStatus, customerName: order.customer_name })
    setUndoPaid(null)
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: `${order.customer_name}: marked ${status.toLowerCase()}` }))
    await load()
    window.setTimeout(() => setUndoStatus(null), 4000)
  }

  const undoStatusChange = async () => {
    if (!undoStatus) return
    const { orderId, previousStatus, customerName } = undoStatus
    const { error: updateError } = await supabase.from('orders').update({ status: previousStatus }).eq('id', orderId)
    if (updateError) {
      setError(updateError.message)
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: updateError.message }))
      return
    }
    await load()
    setUndoStatus(null)
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: `Status restored for ${customerName}` }))
  }

  const markPaid = async (order: Order, amount?: number) => {
    const previousAdvancePaid = Number(order.advance_paid)
    const creditedAmount = amount === undefined
      ? order.total_amount
      : Math.max(0, Math.min(order.total_amount - previousAdvancePaid, amount))
    const nextAdvancePaid = Math.min(order.total_amount, previousAdvancePaid + creditedAmount)
    setUndoPaid({ orderId: order.id, previousAdvancePaid, customerName: order.customer_name })
    setUndoStatus(null)

    const { error: updateError } = await supabase.from('orders').update({ advance_paid: nextAdvancePaid }).eq('id', order.id)
    if (updateError) {
      setUndoPaid(null)
      setError(updateError.message)
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: updateError.message }))
      return
    }
    await load()
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: nextAdvancePaid >= order.total_amount
        ? `Paid in full for ${order.customer_name}`
        : `${order.customer_name}: ₹${creditedAmount.toLocaleString('en-IN')} received · Due ₹${Math.max(0, order.total_amount - nextAdvancePaid).toLocaleString('en-IN')}`,
    }))
    window.setTimeout(() => setUndoPaid(null), 4000)
  }

  const undoPaidChange = async () => {
    if (!undoPaid) return
    const { orderId, previousAdvancePaid, customerName } = undoPaid

    const { error: updateError } = await supabase.from('orders').update({ advance_paid: previousAdvancePaid }).eq('id', orderId)
    if (updateError) {
      setError(updateError.message)
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: updateError.message }))
      setUndoPaid(null)
      return
    }
    await load()

    setUndoPaid(null)
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: `Payment restored for ${customerName}` }))
  }

  const save = async (data: OrderInsert, files: File[]) => {
    const isEdit = Boolean(formOrder?.id)
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) { setError('Please sign in again.'); return }
    if (isEdit && formOrder) {
      const { error: updateError } = await supabase.from('orders').update(data).eq('id', formOrder.id)
      if (updateError) throw updateError
      if (files.length > 0) {
        const uploadedPaths: string[] = []
        for (const file of files) {
          const compressed = await compressImage(file)
          const path = `${auth.user.id}/${formOrder.id}/${storageImageName(file.name)}`
          const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: false })
          if (!upload.error) uploadedPaths.push(upload.data.path)
        }
        if (uploadedPaths.length > 0) {
          await supabase.from('orders').update({ reference_images: [...formOrder.reference_images, ...uploadedPaths] }).eq('id', formOrder.id)
        }
      }
    } else {
      const { data: created, error: insertError } = await supabase.from('orders').insert({ ...data, baker_id: auth.user.id }).select('*').single()
      if (insertError) throw insertError
      if (created) {
        const uploadedPaths: string[] = []
        for (const file of files) {
          const compressed = await compressImage(file)
          const path = `${auth.user.id}/${created.id}/${storageImageName(file.name)}`
          const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: false })
          if (!upload.error) uploadedPaths.push(upload.data.path)
        }
        if (uploadedPaths.length > 0) await supabase.from('orders').update({ reference_images: uploadedPaths }).eq('id', created.id)
      }
    }
    await load()
    setFormOrder(undefined)
    if (overlayHistoryRef.current) {
      overlayHistoryRef.current = false
      window.history.back()
    }
    const customerName = data.customer_name.trim()
    const detail = data.status === 'Cancelled'
      ? `Order cancelled for ${customerName}`
      : isEdit
        ? (formOrder?.status === 'Cancelled' && data.status === 'Confirmed'
          ? `Order restored for ${customerName}`
          : `Changes saved for ${customerName}`)
        : `New order created for ${customerName}`
    if (data.status === 'Cancelled' && formOrder) {
      setUndoStatus({ orderId: formOrder.id, previousStatus: formOrder.status, customerName })
      setUndoPaid(null)
      window.setTimeout(() => setUndoStatus(null), 4000)
    }
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail }))
  }

  const uploadFinal = async (order: Order, file: File) => {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) {
      setError('Please sign in again.')
      return
    }
    const compressed = await compressImage(file)
    const path = `${auth.user.id}/${order.id}/${storageImageName(file.name)}`
    const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: true })
    if (upload.error) throw upload.error
    await supabase.from('orders').update({ final_image_url: upload.data.path }).eq('id', order.id)
    await load()
    setPhotoOrder(null)
    if (overlayHistoryRef.current) {
      overlayHistoryRef.current = false
      window.history.back()
    }
  }

  return <main className="mx-auto min-h-[100dvh] w-full max-w-2xl overflow-x-hidden bg-[#fffbf7] pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] sm:my-3 sm:min-h-[calc(100vh-1.5rem)] sm:rounded-2xl sm:border sm:border-stone-200/80 sm:shadow-[0_20px_25px_-5px_rgba(0,0,0,0.08)]">
    <header className="sticky top-0 z-20 bg-[#fffbf7] px-3.5 pb-2 pt-3 sm:rounded-t-2xl">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2.5 flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5"><h1 className="truncate text-sm font-extrabold text-stone-900">{businessName}</h1><span className="shrink-0 rounded-full border border-orange-200 bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-800">Baker's Buddy</span></div>
            <p className="mt-0.5 text-[11px] text-stone-500">Active slots today: {undeliveredTodayCount}</p>
          </div>
          <button onClick={requestExitConfirmation} aria-label="Sign out" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-600"><LogOut size={16} /></button>
        </div>
        <div className="relative mb-2.5"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone, or flavour" className="h-9 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-9 text-xs font-medium text-stone-900 outline-none focus:border-orange-400" /><button onClick={() => setSearch('')} aria-label="Clear search" className={`absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center ${search?'text-stone-600':'text-stone-300'}`}><X size={14}/></button></div>
        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {([{ key: 'Today', label: `Today (${todayCount})` }, { key: 'Upcoming', label: `Upcoming (${upcomingCount})` }, { key: 'Unpaid', label: `Unpaid (${unpaidCount})` }, { key: 'All', label: `All (${orders.length})` }] as { key: Filter; label: string }[]).map((tab) => <button key={tab.key} onClick={() => setFilter(tab.key)} className={`min-h-8 shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${filter === tab.key ? 'border-orange-600 bg-orange-600 text-white' : 'border-stone-200 bg-white text-stone-700'}`}>{tab.label}</button>)}
        </nav>
      </div>
    </header>
    <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-2xl flex-col gap-2.5 px-3.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)]">
      {error && <div role="alert" className="mb-3 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700"><AlertCircle size={18} />{error}</div>}
      {loading ? <p className="py-12 text-center font-bold text-stone-500">Loading orders…</p> : filtered.length ? <div className="w-full min-w-0 space-y-2">{filtered.map((order) => <div key={order.id} className="w-full min-w-0"><OrderCard order={order} businessName={businessName} onStatusChange={statusChange} onMarkPaid={markPaid} onEdit={openForm} onPhotos={openPhotos} /></div>)}</div> : <div className="py-16 text-center"><p className="text-lg font-black text-stone-800">No orders found</p><p className="mt-1 text-sm text-stone-500">Try another filter or search.</p></div>}
    </div>
    <button onClick={() => openForm(null)} className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1rem)] right-4 z-20 flex h-11 items-center gap-1.5 rounded-full bg-orange-600 px-4 text-[13px] font-bold text-white shadow-[0_10px_20px_rgba(234,88,12,0.28)] sm:right-[calc(50%-304px)]"><Plus size={16} strokeWidth={2.5} />New Order</button>
    {formOrder !== undefined && <OrderFormModal existingOrders={orders} order={formOrder} onClose={closeOverlay} onSave={save} />}
    {photoOrder && <PhotoCompareModal order={photoOrder} onClose={closeOverlay} onUploadFinal={(file) => uploadFinal(photoOrder, file)} />}
    {toast && <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-1/2 z-[60] flex w-[90%] max-w-[380px] -translate-x-1/2 items-center justify-between gap-3 rounded-full border border-stone-700 bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_rgba(0,0,0,0.25)]" role="status" aria-live="polite"><span className="min-w-0 flex-1">{toast}</span>{undoPaid ? <button onClick={undoPaidChange} className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-stone-900">Undo</button> : undoStatus ? <button onClick={undoStatusChange} className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-stone-900">Undo</button> : null}</div>}
    {exitConfirmOpen && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/55 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="exit-confirm-title" onClick={closeExitConfirmation}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 id="exit-confirm-title" className="text-lg font-black text-stone-900">Leave Baker&apos;s Buddy?</h2>
        <p className="mt-2 text-sm text-stone-600">You can safely come back to your orders anytime.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={closeExitConfirmation} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700">Stay here</button>
          <button type="button" onClick={confirmExit} className="tap rounded-xl bg-orange-600 px-3 font-bold text-white">Sign out</button>
        </div>
      </div>
    </div>}
  </main>
}

function parseDeliveryTime(value: string): number {
  const normalized = value.trim()
  if (!normalized) return Number.MAX_SAFE_INTEGER
  const match24 = normalized.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
  if (match24) return Number(match24[1]) * 60 + Number(match24[2])
  const match12 = normalized.match(/^(1[012]|[1-9]):([0-5]\d) ?([ap]m)?$/)
  if (match12) {
    let hours = Number(match12[1])
    if (match12[3]) hours += hours === 12 ? 0 : 12
    return hours * 60 + Number(match12[2])
  }
  return Number.MAX_SAFE_INTEGER
}
