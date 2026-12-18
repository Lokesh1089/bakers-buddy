import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Plus, AlertCircle } from 'lucide-react'
import type { Order, OrderInsert, OrderStatus, Recipe, RecipeInput } from '../types/database'
import { supabase } from '../lib/supabase'
import { compressImage, storageImageName } from '../lib/imageCompress'
import { MAX_ORDER_REFERENCE_IMAGES } from '../lib/orderImageLimits'
import { getLocalDateString, parseDeliveryTimeMinutes } from '../lib/dateTime'
import { cleanPhoneDigits } from '../lib/phone'
import OrderCard from '../components/OrderCard'
import OrderDetailsModal from '../components/OrderDetailsModal'
import OrderFormModal from '../components/OrderFormModal'
import PhotoCompareModal from '../components/PhotoCompareModal'
import ProfileDrawer, { type BakerProfile, type ProfileSaveInput } from '../components/ProfileDrawer'
import RecipeDetailsModal from '../components/RecipeDetailsModal'

type Filter = 'Today' | 'Upcoming' | 'Unpaid' | 'All'
type ExitConfirmMode = 'leave' | 'signout'
interface Props { onSignOut: () => Promise<void>; userId: string }

function ensureAppGuard() {
  if (window.history.state?.appGuard === true) return
  window.history.pushState({ appGuard: true }, '', window.location.href)
}

export default function Dashboard({ onSignOut, userId }: Props) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('Today')
  const [formOrder, setFormOrder] = useState<Order | null | undefined>(undefined)
  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null)
  const [photoOrder, setPhotoOrder] = useState<Order | null>(null)
  const [recipeModal, setRecipeModal] = useState<{ recipe: Recipe; orderWeight: string } | null>(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileInitialRecipeId, setProfileInitialRecipeId] = useState<string | null>(null)
  const [profile, setProfile] = useState<BakerProfile>({
    bakerName: 'Baker',
    bakeryName: sessionStorage.getItem('bakersbuddy-shop-name')?.trim() || 'My Cake Studio',
    photoPath: null,
    photoUrl: null,
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [recipesLoading, setRecipesLoading] = useState(true)
  const [recipesError, setRecipesError] = useState<string | null>(null)
  const [currentTime, setCurrentTime] = useState(() => new Date())
  const [toast, setToast] = useState<string | null>(null)
  const [undoStatus, setUndoStatus] = useState<{ orderId: string; previousStatus: OrderStatus; customerName: string } | null>(null)
  const [undoPaid, setUndoPaid] = useState<{ orderId: string; previousAdvancePaid: number; customerName: string } | null>(null)
  const [exitConfirmMode, setExitConfirmMode] = useState<ExitConfirmMode | null>(null)

  const overlayHistoryRef = useRef(false)
  const rootGuardPushedRef = useRef(false)
  const suppressNextPopRef = useRef(false)
  const formOrderRef = useRef(formOrder)
  const detailsOrderRef = useRef(detailsOrder)
  const photoOrderRef = useRef(photoOrder)
  const recipeModalRef = useRef(recipeModal)
  const profileOpenRef = useRef(profileOpen)
  const exitConfirmModeRef = useRef(exitConfirmMode)
  const nestedOverlayOpenRef = useRef(false)
  const toastTimeoutRef = useRef<number | undefined>(undefined)
  const undoTimeoutRef = useRef<number | undefined>(undefined)

  formOrderRef.current = formOrder
  detailsOrderRef.current = detailsOrder
  photoOrderRef.current = photoOrder
  recipeModalRef.current = recipeModal
  profileOpenRef.current = profileOpen
  exitConfirmModeRef.current = exitConfirmMode
  const businessName = profile.bakeryName
  const avatarInitials = profile.bakerName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'B'

  const openOverlay = (state: Record<string, boolean> = {}) => {
    if (overlayHistoryRef.current) return
    overlayHistoryRef.current = true
    window.history.pushState({ ...window.history.state, bakersBuddyOverlay: true, ...state }, '')
  }

  const requestExitConfirmation = (mode: ExitConfirmMode = 'leave') => {
    exitConfirmModeRef.current = mode
    setExitConfirmMode(mode)
  }

  const closeExitConfirmation = () => {
    exitConfirmModeRef.current = null
    setExitConfirmMode(null)
  }

  const leaveDashboard = () => {
    closeExitConfirmation()
    window.history.go(-2)
  }

  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    if (!rootGuardPushedRef.current) {
      ensureAppGuard()
      rootGuardPushedRef.current = true
    }

    const handlePopState = (event: PopStateEvent) => {
      if (suppressNextPopRef.current) {
        suppressNextPopRef.current = false
        return
      }
      const state = event.state as Record<string, unknown> | null
      const hasDashboardOverlay = formOrderRef.current !== undefined || detailsOrderRef.current !== null || photoOrderRef.current !== null || recipeModalRef.current !== null || profileOpenRef.current

      if (state?.bakersBuddyProfile === true && profileOpenRef.current) return
      if (state?.bakersBuddyOverlay === true && hasDashboardOverlay) return
      if (hasDashboardOverlay) {
        ensureAppGuard()
        overlayHistoryRef.current = false
        formOrderRef.current = undefined
        detailsOrderRef.current = null
        photoOrderRef.current = null
        recipeModalRef.current = null
        profileOpenRef.current = false
        setFormOrder(undefined)
        setDetailsOrder(null)
        setPhotoOrder(null)
        setRecipeModal(null)
        setProfileOpen(false)
        setProfileInitialRecipeId(null)
        if (exitConfirmModeRef.current === 'signout') closeExitConfirmation()
        return
      }
      if (nestedOverlayOpenRef.current) {
        ensureAppGuard()
        nestedOverlayOpenRef.current = false
        return
      }

      window.history.pushState({ appGuard: true }, '', window.location.href)
      if (exitConfirmModeRef.current) {
        closeExitConfirmation()
        return
      }
      requestExitConfirmation('leave')
    }
    const handleNestedOverlayChange = (event: Event) => {
      nestedOverlayOpenRef.current = (event as CustomEvent<boolean>).detail
    }
    window.addEventListener('popstate', handlePopState)
    window.addEventListener('bakersbuddy:nested-overlay-change', handleNestedOverlayChange)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener('bakersbuddy:nested-overlay-change', handleNestedOverlayChange)
      window.history.scrollRestoration = previousScrollRestoration
    }
  }, [userId])

  const closeOverlay = () => {
    setFormOrder(undefined)
    setDetailsOrder(null)
    setPhotoOrder(null)
    setRecipeModal(null)
    if (overlayHistoryRef.current) {
      overlayHistoryRef.current = false
      suppressNextPopRef.current = true
      window.history.back()
    }
  }

  const closeProfileDrawer = () => {
    profileOpenRef.current = false
    setProfileOpen(false)
    setProfileInitialRecipeId(null)
    if (overlayHistoryRef.current) {
      overlayHistoryRef.current = false
      suppressNextPopRef.current = true
      window.history.back()
    }
  }

  const openForm = (order: Order | null) => {
    setDetailsOrder(null)
    setPhotoOrder(null)
    setRecipeModal(null)
    setFormOrder(order)
    openOverlay()
  }

  const openOrderDetails = (order: Order) => {
    setFormOrder(undefined)
    setPhotoOrder(null)
    setRecipeModal(null)
    setDetailsOrder(order)
    openOverlay()
  }

  const openPhotos = (order: Order) => {
    setFormOrder(undefined)
    setDetailsOrder(null)
    setRecipeModal(null)
    setPhotoOrder(order)
    openOverlay()
  }

  const openRecipeModal = (recipe: Recipe, orderWeight: string) => {
    setFormOrder(undefined)
    setDetailsOrder(null)
    setPhotoOrder(null)
    setRecipeModal({ recipe, orderWeight })
    openOverlay()
  }

  const openProfileDrawer = (recipeId: string | null = null) => {
    setProfileInitialRecipeId(recipeId)
    profileOpenRef.current = true
    setProfileOpen(true)
    openOverlay({ bakersBuddyProfile: true })
    void loadProfile()
    void loadRecipes()
  }

  const load = async () => {
    setLoading(true)
    setError(null)
    const { data, error: loadError } = await supabase.from('orders').select('*').order('delivery_date', { ascending: true })
    if (loadError) setError(loadError.message)
    else setOrders((data || []) as Order[])
    setLoading(false)
  }

  const loadProfile = useCallback(async () => {
    setProfileLoading(true)
    setProfileError(null)
    const { data, error: userError } = await supabase.auth.getUser()
    if (userError || !data.user) {
      setProfileError(userError?.message || 'Your profile could not be loaded. Please sign in again.')
      setProfileLoading(false)
      return
    }

    const metadata = data.user.user_metadata as Record<string, unknown>
    const readName = (value: unknown) => typeof value === 'string' ? value.trim() : ''
    const bakerName = readName(metadata.baker_name) || readName(metadata.full_name) || readName(metadata.name) || 'Baker'
    const bakeryName = readName(metadata.business_name) || sessionStorage.getItem('bakersbuddy-shop-name')?.trim() || 'My Cake Studio'
    const photoPath = readName(metadata.profile_photo_path) || null
    let photoUrl: string | null = null
    let photoError: string | null = null
    if (photoPath) {
      const { data: signedPhoto, error: signedPhotoError } = await supabase.storage.from('cake-photos').createSignedUrl(photoPath, 60 * 60)
      if (signedPhotoError) photoError = signedPhotoError.message
      else photoUrl = signedPhoto.signedUrl
    }

    setProfile({ bakerName, bakeryName, photoPath, photoUrl })
    sessionStorage.setItem('bakersbuddy-shop-name', bakeryName)
    setProfileError(photoError)
    setProfileLoading(false)
  }, [])

  const loadRecipes = useCallback(async () => {
    setRecipesLoading(true)
    setRecipesError(null)
    const { data, error: recipeLoadError } = await supabase.from('recipes').select('*').eq('baker_id', userId).order('flavour_name', { ascending: true })
    if (recipeLoadError) {
      setRecipesError(recipeLoadError.message)
      setRecipes([])
    } else {
      setRecipes((data || []) as Recipe[])
    }
    setRecipesLoading(false)
  }, [userId])

  useEffect(() => { void load() }, [])
  useEffect(() => {
    void loadProfile()
    void loadRecipes()
  }, [loadProfile, loadRecipes])
  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date())
    const timer = window.setInterval(updateTime, 60_000)
    document.addEventListener('visibilitychange', updateTime)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', updateTime)
    }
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
      if (undoTimeoutRef.current !== undefined) window.clearTimeout(undoTimeoutRef.current)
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

  const saveProfile = async ({ bakerName, bakeryName, photoFile, removePhoto }: ProfileSaveInput) => {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!auth.user) throw new Error('Please sign in again before saving your profile.')

    const previousPhotoPath = profile.photoPath
    let nextPhotoPath = removePhoto ? null : previousPhotoPath
    let uploadedPhotoPath: string | null = null
    if (photoFile) {
      const compressed = await compressImage(photoFile)
      const path = `${auth.user.id}/profile/${storageImageName(photoFile.name)}`
      const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: false })
      if (upload.error) throw upload.error
      uploadedPhotoPath = upload.data.path
      nextPhotoPath = uploadedPhotoPath
    }

    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        ...auth.user.user_metadata,
        baker_name: bakerName,
        business_name: bakeryName,
        profile_photo_path: nextPhotoPath,
      },
    })
    if (updateError) {
      if (uploadedPhotoPath) {
        const { error: cleanupError } = await supabase.storage.from('cake-photos').remove([uploadedPhotoPath])
        if (cleanupError) throw new Error(`${updateError.message}. Uploaded photo cleanup failed: ${cleanupError.message}`)
      }
      throw updateError
    }

    let photoUrl: string | null = null
    let saveWarning: string | null = null
    if (nextPhotoPath) {
      const { data: signedPhoto, error: signedPhotoError } = await supabase.storage.from('cake-photos').createSignedUrl(nextPhotoPath, 60 * 60)
      if (signedPhotoError) saveWarning = signedPhotoError.message
      else photoUrl = signedPhoto.signedUrl
    }
    if (previousPhotoPath && previousPhotoPath !== nextPhotoPath) {
      const { error: removeError } = await supabase.storage.from('cake-photos').remove([previousPhotoPath])
      if (removeError) saveWarning = `Profile saved, but the previous photo could not be removed: ${removeError.message}`
    }

    setProfile({ bakerName, bakeryName, photoPath: nextPhotoPath, photoUrl })
    sessionStorage.setItem('bakersbuddy-shop-name', bakeryName)
    setProfileError(saveWarning)
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: saveWarning ? `Profile saved for ${bakerName}. ${saveWarning}` : `Profile changes saved for ${bakerName}`,
    }))
  }

  const saveRecipe = async (recipe: RecipeInput, recipeId?: string) => {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!auth.user) throw new Error('Please sign in again before saving recipes.')
    const normalizedName = recipe.flavour_name.trim().toLocaleLowerCase()
    const existingRecipe = recipes.find((item) =>
      item.id !== recipeId && item.flavour_name.trim().toLocaleLowerCase() === normalizedName,
    )
    if (existingRecipe) throw new Error(`A recipe named "${existingRecipe.flavour_name}" already exists. Choose a different flavour name.`)

    let savedRecipe: Recipe
    if (recipeId) {
      const { data, error: updateError } = await supabase.from('recipes').update(recipe).eq('id', recipeId).eq('baker_id', auth.user.id).select('*').single()
      if (updateError?.code === '23505') throw new Error('A recipe with this flavour name already exists. Choose a different name.')
      if (updateError) throw updateError
      savedRecipe = data as Recipe
    } else {
      const { data, error: insertError } = await supabase.from('recipes').insert({ ...recipe, baker_id: auth.user.id }).select('*').single()
      if (insertError?.code === '23505') throw new Error('A recipe with this flavour name already exists. Choose a different name.')
      if (insertError) throw insertError
      savedRecipe = data as Recipe
    }
    setRecipes((current) => recipeId
      ? current.map((item) => item.id === recipeId ? savedRecipe : item).sort((a, b) => a.flavour_name.localeCompare(b.flavour_name))
      : [...current, savedRecipe].sort((a, b) => a.flavour_name.localeCompare(b.flavour_name)))
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: recipeId ? `Recipe updated: ${savedRecipe.flavour_name}` : `Recipe saved: ${savedRecipe.flavour_name}`,
    }))
  }

  const deleteRecipe = async (recipe: Recipe) => {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError) throw authError
    if (!auth.user) throw new Error('Please sign in again before deleting recipes.')

    const { error: deleteError } = await supabase
      .from('recipes')
      .delete()
      .eq('id', recipe.id)
      .eq('baker_id', auth.user.id)
    if (deleteError) throw deleteError

    setRecipes((current) => current.filter((item) => item.id !== recipe.id))
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: `Recipe deleted: ${recipe.flavour_name}`,
    }))
  }

  const today = getLocalDateString(currentTime)

  const scheduleUndoClear = () => {
    if (undoTimeoutRef.current !== undefined) window.clearTimeout(undoTimeoutRef.current)
    undoTimeoutRef.current = window.setTimeout(() => {
      setUndoStatus(null)
      setUndoPaid(null)
      undoTimeoutRef.current = undefined
    }, 4000)
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const phoneQuery = cleanPhoneDigits(search)

    return orders
      .filter((order) => {
        const matches = !query || (phoneQuery.length > 0 && cleanPhoneDigits(order.customer_phone).includes(phoneQuery)) ||
          order.customer_name.toLowerCase().includes(query) || order.flavour.toLowerCase().includes(query)

        if (!matches) return false
        if (query) return true
        if (filter === 'Today') return order.status !== 'Cancelled' && order.delivery_date === today
        if (filter === 'Upcoming') return order.status !== 'Cancelled' && order.delivery_date > today
        if (filter === 'Unpaid') return order.status !== 'Cancelled' && Number(order.total_amount) > Number(order.advance_paid)
        return true
      })
      .sort((a, b) => {
        if (query) return a.delivery_date.localeCompare(b.delivery_date) || parseDeliveryTimeMinutes(a.delivery_time) - parseDeliveryTimeMinutes(b.delivery_time)
        if (filter === 'Today' || filter === 'Upcoming') {
          const dateDiff = a.delivery_date.localeCompare(b.delivery_date)
          if (dateDiff !== 0) return dateDiff
          return parseDeliveryTimeMinutes(a.delivery_time) - parseDeliveryTimeMinutes(b.delivery_time)
        }
        return 0
      })
  }, [orders, search, filter, today])

  const todayCount = orders.filter((order) => order.status !== 'Cancelled' && order.delivery_date === today).length
  const undeliveredTodayCount = orders.filter((order) => order.status === 'Confirmed' && order.delivery_date === today).length
  const upcomingCount = orders.filter((order) => order.status !== 'Cancelled' && order.delivery_date > today).length
  const unpaidCount = orders.filter((order) => order.status !== 'Cancelled' && Number(order.total_amount) > Number(order.advance_paid)).length
  const greeting = currentTime.getHours() < 12 ? 'Good morning' : currentTime.getHours() < 17 ? 'Good afternoon' : 'Good evening'
  const todaySummaryMessage = loading
    ? "Getting today's orders ready…"
    : undeliveredTodayCount > 0
      ? `${undeliveredTodayCount} sweet ${undeliveredTodayCount === 1 ? 'order' : 'orders'} waiting today. Let's bake some smiles!`
      : todayCount > 0
        ? "All of today's orders are delivered. Take a well-earned breather!"
        : 'No active orders today. Dream up something sweet!'

  const recipeForOrder = (order: Order) => {
    const flavour = order.flavour.trim().toLocaleLowerCase()
    const matchingRecipes = recipes.filter((recipe) => recipe.flavour_name.trim().toLocaleLowerCase() === flavour)
    if (!matchingRecipes.length) return null
    const normalizeWeight = (weight: string) => weight.trim().replace(/^for\s+/i, '').replace(/\s+/g, '').toLocaleLowerCase()
    return matchingRecipes.find((recipe) => normalizeWeight(recipe.weight) === normalizeWeight(order.weight)) ?? matchingRecipes[0]
  }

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
    scheduleUndoClear()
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
    scheduleUndoClear()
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
    const availableReferenceSlots = Math.max(0, MAX_ORDER_REFERENCE_IMAGES - data.reference_images.length)
    if (files.length > availableReferenceSlots) {
      throw new Error(`An order can have up to ${MAX_ORDER_REFERENCE_IMAGES} reference photos.`)
    }
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) { setError('Please sign in again.'); return }
    let photoCleanupWarning: string | null = null
    let photoUploadWarning: string | null = null
    if (isEdit && formOrder) {
      const { error: updateError } = await supabase.from('orders').update(data).eq('id', formOrder.id)
      if (updateError) throw updateError
      if (files.length > 0) {
        const uploadedPaths: string[] = []
        for (const file of files) {
          const compressed = await compressImage(file)
          const path = `${auth.user.id}/${formOrder.id}/${storageImageName(file.name)}`
          const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: false })
          if (upload.error) {
            photoUploadWarning = `A reference photo could not be uploaded: ${upload.error.message}`
          } else {
            uploadedPaths.push(upload.data.path)
          }
        }
        if (uploadedPaths.length > 0) {
          const { error: referenceUpdateError } = await supabase.from('orders').update({ reference_images: [...data.reference_images, ...uploadedPaths] }).eq('id', formOrder.id)
          if (referenceUpdateError) photoUploadWarning = `Reference photos could not be attached: ${referenceUpdateError.message}`
        }
      }
      const removedPaths = formOrder.reference_images.filter((path) => !data.reference_images.includes(path))
      if (removedPaths.length > 0) {
        const { error: removeError } = await supabase.storage.from('cake-photos').remove(removedPaths)
        if (removeError) photoCleanupWarning = `Order saved, but removed photo files could not be deleted: ${removeError.message}`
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
          if (upload.error) {
            photoUploadWarning = `A reference photo could not be uploaded: ${upload.error.message}`
          } else {
            uploadedPaths.push(upload.data.path)
          }
        }
        if (uploadedPaths.length > 0) {
          const { error: referenceUpdateError } = await supabase.from('orders').update({ reference_images: uploadedPaths }).eq('id', created.id)
          if (referenceUpdateError) photoUploadWarning = `Reference photos could not be attached: ${referenceUpdateError.message}`
        }
      }
    }
    await load()
    closeOverlay()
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
      scheduleUndoClear()
    }
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: [detail, photoUploadWarning, photoCleanupWarning].filter(Boolean).join('. '),
    }))
  }

  const uploadFinal = async (order: Order, file: File) => {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth.user) {
      throw new Error('Please sign in again before uploading photos.')
    }
    const previousFinalPath = order.final_image_url
    const compressed = await compressImage(file)
    const path = `${auth.user.id}/${order.id}/${storageImageName(file.name)}`
    const upload = await supabase.storage.from('cake-photos').upload(path, compressed, { contentType: 'image/webp', upsert: true })
    if (upload.error) throw upload.error

    const { error: updateError } = await supabase
      .from('orders')
      .update({ final_image_url: upload.data.path })
      .eq('id', order.id)
    if (updateError) {
      await supabase.storage.from('cake-photos').remove([upload.data.path])
      throw updateError
    }

    let cleanupWarning: string | null = null
    if (previousFinalPath && previousFinalPath !== upload.data.path) {
      const { error: removeError } = await supabase.storage.from('cake-photos').remove([previousFinalPath])
      if (removeError) cleanupWarning = `Previous finished photo could not be removed: ${removeError.message}`
    }

    await load()
    closeOverlay()
    window.dispatchEvent(new CustomEvent('bakersbuddy:toast', {
      detail: cleanupWarning ? `Finished cake photo saved for ${order.customer_name}. ${cleanupWarning}` : `Finished cake photo saved for ${order.customer_name}`,
    }))
  }

  const confirmSignOut = async () => {
    closeExitConfirmation()
    try {
      await onSignOut()
    } catch (signOutError) {
      const message = signOutError instanceof Error ? signOutError.message : 'Unable to sign out.'
      setError(message)
      window.dispatchEvent(new CustomEvent('bakersbuddy:toast', { detail: message }))
    }
  }

  return <main className="mx-auto min-h-[100dvh] w-full max-w-2xl overflow-x-hidden bg-[#fffbf7] pb-[calc(env(safe-area-inset-bottom,0px)+7rem)] sm:my-3 sm:min-h-[calc(100vh-1.5rem)] sm:rounded-2xl sm:border sm:border-stone-200/80 sm:shadow-[0_20px_25px_-5px_rgba(0,0,0,0.08)]">
    <header className="sticky top-0 z-20 bg-[#fffbf7] px-3.5 pb-2 pt-3 sm:rounded-t-2xl">
      <div className="mx-auto max-w-2xl">
        <div className="mb-2.5 flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h1 className="truncate text-lg font-black leading-6 text-stone-900">{businessName}</h1>
              <span className="shrink-0 rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">Baker&apos;s Buddy</span>
            </div>
            <p className="mt-0.5 truncate text-xs font-bold leading-4 text-stone-700">{greeting}, {profile.bakerName}! ✨</p>
            <p className="mt-0.5 text-[11px] leading-4 text-stone-500">{todaySummaryMessage}</p>
          </div>
          <button type="button" onClick={() => openProfileDrawer()} aria-label={`Open ${profile.bakerName} profile`} className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-orange-200 bg-orange-100 text-sm font-black text-orange-800 shadow-sm">
            {profile.photoUrl ? <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" /> : avatarInitials}
          </button>
        </div>
        <div className="relative mb-2.5"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone, or flavour" className="h-9 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-9 text-xs font-medium text-stone-900 outline-none focus:border-orange-400" /><button onClick={() => setSearch('')} aria-label="Clear search" className={`absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center ${search?'text-stone-600':'text-stone-300'}`}><X size={14}/></button></div>
        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {([{ key: 'Today', label: `Today (${todayCount})` }, { key: 'Upcoming', label: `Upcoming (${upcomingCount})` }, { key: 'Unpaid', label: `Unpaid (${unpaidCount})` }, { key: 'All', label: `All (${orders.length})` }] as { key: Filter; label: string }[]).map((tab) => <button key={tab.key} onClick={() => setFilter(tab.key)} className={`min-h-8 shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${filter === tab.key ? 'border-orange-600 bg-orange-600 text-white' : 'border-stone-200 bg-white text-stone-700'}`}>{tab.label}</button>)}
        </nav>
      </div>
    </header>
    <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-2xl flex-col gap-2.5 px-3.5 pt-1.5 pb-[calc(env(safe-area-inset-bottom,0px)+7rem)]">
      {error && <div role="alert" className="mb-3 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700"><AlertCircle size={18} />{error}</div>}
      {loading ? <p className="py-12 text-center font-bold text-stone-500">Loading orders…</p> : filtered.length ? <div className="w-full min-w-0 space-y-2">{filtered.map((order) => <div key={order.id} className="w-full min-w-0"><OrderCard order={order} businessName={businessName} recipe={recipeForOrder(order)} onViewDetails={openOrderDetails} onRecipeInfo={openRecipeModal} onStatusChange={statusChange} onMarkPaid={markPaid} onEdit={openForm} onPhotos={openPhotos} /></div>)}</div> : <div className="py-16 text-center"><p className="text-lg font-black text-stone-800">No orders found</p><p className="mt-1 text-sm text-stone-500">Try another filter or search.</p></div>}
    </div>
    <button onClick={() => openForm(null)} className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+1rem)] right-4 z-20 flex h-11 items-center gap-1.5 rounded-full bg-orange-600 px-4 text-[13px] font-bold text-white shadow-[0_10px_20px_rgba(234,88,12,0.28)] sm:right-[calc(50%-304px)]"><Plus size={16} strokeWidth={2.5} />New Order</button>
    {detailsOrder && <OrderDetailsModal order={detailsOrder} onClose={closeOverlay} onEdit={openForm} onPhotos={openPhotos} />}
    {formOrder !== undefined && <OrderFormModal existingOrders={orders} order={formOrder} onClose={closeOverlay} onSave={save} />}
    {photoOrder && <PhotoCompareModal order={photoOrder} onClose={closeOverlay} onUploadFinal={(file) => uploadFinal(photoOrder, file)} />}
    {recipeModal && <RecipeDetailsModal recipe={recipeModal.recipe} orderWeight={recipeModal.orderWeight} onClose={closeOverlay} />}
    {profileOpen && <ProfileDrawer
      profile={profile}
      loading={profileLoading}
      error={profileError}
      recipes={recipes}
      recipesLoading={recipesLoading}
      recipesError={recipesError}
      initialRecipeId={profileInitialRecipeId}
      supportNumber={__BAKERSBUDDY_SUPPORT_WHATSAPP_NUMBER__}
      onSaveProfile={saveProfile}
      onSaveRecipe={saveRecipe}
      onDeleteRecipe={deleteRecipe}
      onRequestSignOut={() => requestExitConfirmation('signout')}
      onClose={closeProfileDrawer}
    />}
    {toast && <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+4.75rem)] left-1/2 z-[100] flex w-[90%] max-w-[380px] -translate-x-1/2 items-center justify-between gap-3 rounded-full border border-stone-700 bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_rgba(0,0,0,0.25)]" role="status" aria-live="polite"><span className="min-w-0 flex-1">{toast}</span>{undoPaid ? <button onClick={undoPaidChange} className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-stone-900">Undo</button> : undoStatus ? <button onClick={undoStatusChange} className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-stone-900">Undo</button> : null}</div>}
    {exitConfirmMode && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/55 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="exit-confirm-title" onClick={closeExitConfirmation}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h2 id="exit-confirm-title" className="text-lg font-black text-stone-900">{exitConfirmMode === 'leave' ? "Leave Baker's Buddy?" : "Sign out of Baker's Buddy?"}</h2>
        <p className="mt-2 text-sm text-stone-600">{exitConfirmMode === 'leave' ? 'Are you sure you want to leave the app?' : 'Are you sure you want to sign out of your account?'}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={closeExitConfirmation} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700">Stay Here</button>
          <button type="button" onClick={exitConfirmMode === 'leave' ? leaveDashboard : () => void confirmSignOut()} className="tap rounded-xl bg-orange-600 px-3 font-bold text-white">{exitConfirmMode === 'leave' ? 'Leave' : 'Sign out'}</button>
        </div>
      </div>
    </div>}
  </main>
}
