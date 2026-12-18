import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Camera, LoaderCircle, X } from 'lucide-react'
import type { Order } from '../types/database'
import { supabase } from '../lib/supabase'

interface Props {
  order: Order
  onClose: () => void
  onUploadFinal: (file: File) => Promise<void>
}

export default function PhotoCompareModal({ order, onClose, onUploadFinal }: Props) {
  const [refs, setRefs] = useState<string[]>([])
  const [final, setFinal] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [previewImage, setPreviewImage] = useState<{ url: string; name: string } | null>(null)
  const finalPhotoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let mounted = true
    setRefs([])
    setFinal(null)

    void Promise.all(
      order.reference_images.map(async (path) => {
        const result = await supabase.storage.from('cake-photos').createSignedUrl(path, 3600)
        return result.data?.signedUrl || ''
      }),
    ).then((urls) => {
      if (mounted) setRefs(urls.filter(Boolean))
    })

    if (order.final_image_url) {
      void supabase.storage
        .from('cake-photos')
        .createSignedUrl(order.final_image_url, 3600)
        .then((result) => {
          if (mounted) setFinal(result.data?.signedUrl || null)
        })
    }

    return () => {
      mounted = false
    }
  }, [order])

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (previewImage) {
        setPreviewImage(null)
        return
      }
      if (!uploading) onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose, uploading, previewImage])

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploading(true)
    setUploadError(null)
    try {
      await onUploadFinal(file)
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Unable to upload finished cake photo.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-compare-title"
      onClick={() => {
        if (!uploading) onClose()
      }}
    >
      <div
        className="safe-bottom max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 sm:max-w-2xl sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-orange-600">Photos</p>
            <h2 id="photo-compare-title" className="text-xl font-black text-stone-900">
              {order.customer_name}
            </h2>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600 disabled:opacity-50"
            aria-label="Close photos"
          >
            <X size={17} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-black text-stone-900">Reference</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${order.reference_images.length > 0 ? 'bg-orange-100 text-orange-800' : 'bg-stone-100 text-stone-500'}`}>
                {order.reference_images.length === 0
                  ? 'None'
                  : order.reference_images.length === 1
                    ? '1 uploaded'
                    : `${order.reference_images.length} uploaded`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {refs.length ? (
                refs.map((url, index) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setPreviewImage({ url, name: `Reference ${index + 1}` })}
                    className="block w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
                    aria-label={`View reference photo ${index + 1} full screen`}
                  >
                    <img
                      src={url}
                      alt={`Reference ${index + 1}`}
                      className="aspect-square w-full object-cover"
                    />
                  </button>
                ))
              ) : (
                <div className="col-span-2 grid aspect-square place-items-center rounded-xl bg-stone-100 text-sm font-bold text-stone-500">
                  No references
                </div>
              )}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="font-black text-stone-900">Finished cake</h3>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${order.final_image_url ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-500'}`}>
                {order.final_image_url ? 'Uploaded' : 'Pending'}
              </span>
            </div>
            <input
              ref={finalPhotoInputRef}
              type="file"
              accept="image/*"
              disabled={uploading}
              className="hidden"
              onChange={(event) => void upload(event)}
            />
            {final ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setPreviewImage({ url: final, name: 'Finished cake' })}
                  className="block w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
                  aria-label="View finished cake photo full screen"
                >
                  <img
                    src={final}
                    alt="Finished cake"
                    className="aspect-square w-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => finalPhotoInputRef.current?.click()}
                  className="tap inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-3 text-sm font-bold text-stone-800 disabled:opacity-60"
                >
                  {uploading ? <LoaderCircle className="animate-spin" size={16} /> : <Camera size={16} />}
                  {uploading ? 'Uploading…' : 'Replace final photo'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={() => finalPhotoInputRef.current?.click()}
                className="grid aspect-square w-full cursor-pointer place-items-center rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 text-orange-700 disabled:opacity-60"
              >
                <span className="flex flex-col items-center gap-2 font-black">
                  {uploading ? <LoaderCircle className="animate-spin" /> : <Camera />}
                  {uploading ? 'Uploading…' : 'Upload final photo'}
                </span>
              </button>
            )}
            {uploadError && (
              <p role="alert" className="mt-2 rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-700">
                {uploadError}
              </p>
            )}
          </section>
        </div>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-950/85 p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Full image preview"
          onClick={(event) => {
            event.stopPropagation()
            setPreviewImage(null)
          }}
        >
          <div
            className="flex max-h-[94dvh] w-full max-w-3xl flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex w-full items-center justify-between gap-3 text-white">
              <p className="min-w-0 truncate text-sm font-bold">{previewImage.name}</p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15"
                aria-label="Close image preview"
              >
                <X size={20} />
              </button>
            </div>
            <img
              src={previewImage.url}
              alt={previewImage.name}
              className="max-h-[82dvh] max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
