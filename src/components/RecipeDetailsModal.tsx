import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { Recipe } from '../types/database'

interface Props {
  recipe: Recipe
  orderWeight?: string
  onClose: () => void
}

export default function RecipeDetailsModal({ recipe, orderWeight, onClose }: Props) {
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-details-modal-title"
      onClick={onClose}
    >
      <div
        className="safe-bottom max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-wide text-orange-600">Recipe Details</p>
            <h2 id="recipe-details-modal-title" className="mt-0.5 break-words text-xl font-black text-stone-900">
              {recipe.flavour_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600"
            aria-label="Close recipe details"
          >
            <X size={17} />
          </button>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-medium text-stone-600">
            Measurement is for <span className="font-bold text-red-600">&ldquo;{recipe.weight}&rdquo;</span>.
            {orderWeight ? <> Order weight is <span className="font-bold text-red-600">{orderWeight}</span>.</> : null}
          </p>

          <section className="rounded-xl bg-stone-50 p-3">
            <h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-stone-700">Ingredients</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-stone-800">{recipe.ingredients}</p>
          </section>

          <section className="rounded-xl bg-stone-50 p-3">
            <h3 className="mb-1.5 text-xs font-black uppercase tracking-wide text-stone-700">Instructions</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-stone-800">
              {recipe.baking_notes || 'No baking or prep notes saved.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
