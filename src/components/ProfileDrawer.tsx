import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BookOpen, Camera, ChevronRight, CircleHelp, LogOut, MessageCircle, Trash2, UserRound, X } from 'lucide-react'
import type { Recipe, RecipeInput } from '../types/database'
import RecipeBook from './RecipeBook'

export interface BakerProfile {
  bakerName: string
  bakeryName: string
  photoPath: string | null
  photoUrl: string | null
}

export interface ProfileSaveInput {
  bakerName: string
  bakeryName: string
  photoFile: File | null
  removePhoto: boolean
}

interface Props {
  profile: BakerProfile
  loading: boolean
  error: string | null
  recipes: Recipe[]
  recipesLoading: boolean
  recipesError: string | null
  initialRecipeId?: string | null
  supportNumber: string
  onSaveProfile: (input: ProfileSaveInput) => Promise<void>
  onSaveRecipe: (recipe: RecipeInput, recipeId?: string) => Promise<void>
  onDeleteRecipe: (recipe: Recipe) => Promise<void>
  onRequestSignOut: () => void
  onClose: () => void
}

type DrawerSection = 'profile' | 'recipes' | 'support'

const getInitials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'B'

export default function ProfileDrawer({
  profile,
  loading,
  error,
  recipes,
  recipesLoading,
  recipesError,
  initialRecipeId,
  supportNumber,
  onSaveProfile,
  onSaveRecipe,
  onDeleteRecipe,
  onRequestSignOut,
  onClose,
}: Props) {
  const [section, setSection] = useState<DrawerSection>(initialRecipeId ? 'recipes' : 'profile')
  const [editing, setEditing] = useState(false)
  const [bakerName, setBakerName] = useState(profile.bakerName)
  const [bakeryName, setBakeryName] = useState(profile.bakeryName)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) return
    setBakerName(profile.bakerName)
    setBakeryName(profile.bakeryName)
  }, [editing, profile.bakerName, profile.bakeryName])

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null)
      return
    }
    const url = URL.createObjectURL(photoFile)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photoFile])

  const startEditing = () => {
    setBakerName(profile.bakerName)
    setBakeryName(profile.bakeryName)
    setPhotoFile(null)
    setRemovePhoto(false)
    setSaveError(null)
    setEditing(true)
  }

  const cancelEditing = () => {
    setEditing(false)
    setPhotoFile(null)
    setRemovePhoto(false)
    setSaveError(null)
  }

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setSaveError('Choose an image file for your profile photo.')
      setPhotoFile(null)
      return
    }
    setSaveError(null)
    setPhotoFile(file)
    setRemovePhoto(false)
  }

  const saveProfile = async () => {
    if (!bakerName.trim() || !bakeryName.trim()) {
      setSaveError('Enter both your name and bakery name.')
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      await onSaveProfile({
        bakerName: bakerName.trim(),
        bakeryName: bakeryName.trim(),
        photoFile,
        removePhoto,
      })
      setEditing(false)
      setPhotoFile(null)
      setRemovePhoto(false)
    } catch (saveProfileError) {
      setSaveError(saveProfileError instanceof Error ? saveProfileError.message : 'Unable to save profile changes.')
    } finally {
      setSaving(false)
    }
  }

  const visiblePhoto = editing
    ? photoPreview ?? (removePhoto ? null : profile.photoUrl)
    : profile.photoUrl
  const whatsappNumber = supportNumber.replace(/\D/g, '')
  const supportMessage = "Hi, I need help with Baker's Buddy."
  const whatsappUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(supportMessage)}` : null
  const sectionTitle = section === 'profile' ? 'Your Profile' : section === 'recipes' ? 'Recipes' : 'Support'

  return <div className="fixed inset-0 z-[70] flex items-end justify-center bg-stone-950/55 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="profile-drawer-title" onClick={onClose}>
    <div className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#fffaf3] shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-orange-100 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          {section !== 'profile' && <button type="button" onClick={() => setSection('profile')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-stone-700" aria-label="Back to profile"><ChevronRight className="rotate-180" size={18} /></button>}
          <div className="min-w-0">
            <p className="truncate text-[10px] font-black uppercase tracking-[0.16em] text-orange-700">{section === 'recipes' ? profile.bakeryName || 'My Bakery' : "Baker's Buddy"}</p>
            <h2 id="profile-drawer-title" className="truncate text-lg font-black text-stone-900">{sectionTitle}</h2>
          </div>
        </div>
        <button type="button" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-stone-600" aria-label="Close profile"><X size={19} /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] sm:p-5">
        {section === 'profile' && <>
          {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
          <section className="rounded-2xl border border-orange-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0">
                {editing ? <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Change profile photo" className="relative grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-orange-100 text-xl font-black text-orange-800 ring-4 ring-orange-50">
                  {visiblePhoto ? <img src={visiblePhoto} alt="" className="h-full w-full object-cover" /> : getInitials(bakerName || profile.bakerName)}
                  <span className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-orange-600 text-white"><Camera size={14} /></span>
                </button> : <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-orange-100 text-xl font-black text-orange-800 ring-4 ring-orange-50">
                  {visiblePhoto ? <img src={visiblePhoto} alt={`${profile.bakerName}'s profile`} className="h-full w-full object-cover" /> : getInitials(bakerName || profile.bakerName)}
                </div>}
                {editing && <>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoChange} className="sr-only" aria-label="Choose profile photo" />
                  {(photoFile || (profile.photoPath && !removePhoto)) && <button type="button" onClick={() => {
                    if (photoFile) {
                      setPhotoFile(null)
                      setRemovePhoto(false)
                    } else {
                      setRemovePhoto(true)
                    }
                    setSaveError(null)
                  }} className="absolute -bottom-1 -left-1 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-stone-800 text-white" aria-label={photoFile ? 'Clear selected profile photo' : 'Remove profile photo'} title={photoFile ? 'Clear selected photo' : 'Remove profile photo'}><Trash2 size={13} /></button>}
                </>}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Baker</p>
                <h3 className="break-words text-xl font-black text-stone-900">{profile.bakerName || 'Baker'}</h3>
                <p className="mt-1 break-words text-sm font-semibold text-stone-600">{profile.bakeryName || 'My Bakery'}</p>
                {editing && <p className="mt-1 text-xs font-medium text-stone-500">Tap the camera to change photo.</p>}
              </div>
            </div>
            {editing ? <div className="mt-5 space-y-3 border-t border-stone-100 pt-4">
              <label className="block text-sm font-bold text-stone-700">Baker Name
                <input value={bakerName} onChange={(event) => setBakerName(event.target.value)} maxLength={80} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 bg-white px-3 outline-none focus:border-orange-400" />
              </label>
              <label className="block text-sm font-bold text-stone-700">Bakery Name
                <input value={bakeryName} onChange={(event) => setBakeryName(event.target.value)} maxLength={100} className="tap mt-1 w-full rounded-xl border-2 border-stone-200 bg-white px-3 outline-none focus:border-orange-400" />
              </label>
              <div>
                <p className="text-xs font-medium text-stone-500">Use the camera or trash icon on the profile photo.</p>
              </div>
              {saveError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{saveError}</p>}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onClick={cancelEditing} disabled={saving} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700">Cancel</button>
                <button type="button" onClick={() => void saveProfile()} disabled={saving} className="tap rounded-xl bg-orange-600 px-3 font-extrabold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save Changes'}</button>
              </div>
            </div> : <button type="button" onClick={startEditing} className="tap mt-4 w-full rounded-xl bg-orange-600 px-4 font-extrabold text-white">Edit Profile</button>}
            {loading && <p className="mt-3 text-center text-xs font-semibold text-stone-500">Refreshing profile…</p>}
          </section>

          <nav aria-label="Profile sections" className="mt-4 space-y-2">
            <button type="button" onClick={() => setSection('recipes')} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-orange-100 bg-white px-4 text-left shadow-sm">
              <BookOpen className="shrink-0 text-orange-700" size={19} /><span className="flex-1 font-extrabold text-stone-800">Recipes</span><ChevronRight className="text-stone-400" size={18} />
            </button>
            <button type="button" onClick={() => setSection('support')} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-orange-100 bg-white px-4 text-left shadow-sm">
              <CircleHelp className="shrink-0 text-orange-700" size={19} /><span className="flex-1 font-extrabold text-stone-800">WhatsApp Support</span><ChevronRight className="text-stone-400" size={18} />
            </button>
            <button type="button" onClick={onRequestSignOut} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 text-left">
              <LogOut className="shrink-0 text-red-700" size={19} /><span className="flex-1 font-extrabold text-red-800">Sign out</span><ChevronRight className="text-red-400" size={18} />
            </button>
          </nav>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-400"><UserRound size={13} />Your profile is private to your account.</p>
        </>}

        {section === 'recipes' && <RecipeBook
          recipes={recipes}
          loading={recipesLoading}
          error={recipesError}
          initialRecipeId={initialRecipeId}
          onSave={onSaveRecipe}
          onDelete={onDeleteRecipe}
          onBack={onClose}
        />}

        {section === 'support' && <section className="rounded-2xl border border-green-100 bg-white p-4 shadow-sm">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-green-50 text-green-700" aria-hidden="true"><MessageCircle size={25} /></div>
          <h3 className="text-lg font-black text-stone-900">WhatsApp Support</h3>
          <p className="mt-1 text-sm leading-6 text-stone-600">Need a hand with Baker&apos;s Buddy? Send us a message and we&apos;ll be happy to help.</p>
          <div className="mt-4 rounded-xl bg-stone-50 p-3">
            <p className="text-xs font-black uppercase tracking-wide text-stone-500">WhatsApp number</p>
            <p className="mt-1 font-extrabold text-stone-800">{whatsappNumber ? `+${whatsappNumber}` : 'Not configured yet'}</p>
          </div>
          {whatsappUrl
            ? <a href={whatsappUrl} target="_blank" rel="noreferrer" className="tap mt-4 flex w-full items-center justify-center rounded-xl bg-green-700 font-extrabold text-white">Chat on WhatsApp</a>
            : <div>
              <button type="button" disabled className="tap mt-4 w-full cursor-not-allowed rounded-xl bg-green-700 font-extrabold text-white opacity-50">Chat on WhatsApp</button>
              <p className="mt-2 text-center text-xs font-medium text-stone-500">The bakery owner can enable this by setting BAKERSBUDDY_SUPPORT_WHATSAPP_NUMBER in Vercel.</p>
            </div>}
        </section>}
      </div>
    </div>
  </div>
}
