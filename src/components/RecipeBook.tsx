import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ChevronRight, Copy, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { Recipe, RecipeInput } from '../types/database'

interface Props {
  recipes: Recipe[]
  loading: boolean
  error: string | null
  initialRecipeId?: string | null
  onSave: (recipe: RecipeInput, recipeId?: string) => Promise<void>
  onDelete: (recipe: Recipe) => Promise<void>
  onBack: () => void
}

const stripForPrefix = (weight: string) => weight.trim().replace(/^for\s+/i, '')
const normalizeFlavourName = (name: string) => name.trim().toLocaleLowerCase()

export default function RecipeBook({ recipes, loading, error, initialRecipeId, onSave, onDelete, onBack }: Props) {
  const [search, setSearch] = useState('')
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(initialRecipeId ?? null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null)
  const [duplicateSource, setDuplicateSource] = useState<Recipe | null>(null)
  const [duplicateName, setDuplicateName] = useState('')
  const [weightValue, setWeightValue] = useState('')
  const [editorError, setEditorError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const editorHistoryRef = useRef(false)
  const flavourRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setSelectedRecipeId(initialRecipeId ?? null)
    setDeleteConfirmOpen(false)
    setDeleteError(null)
  }, [initialRecipeId])

  useEffect(() => {
    if (!editorOpen) return
    const handlePopState = () => {
      editorHistoryRef.current = false
      setEditorOpen(false)
      setEditorError(null)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [editorOpen])

  const getDuplicateName = (recipe: Recipe) => {
    const baseName = `${recipe.flavour_name} Copy`
    let name = baseName
    let suffix = 2
    while (recipes.some((item) => normalizeFlavourName(item.flavour_name) === normalizeFlavourName(name))) {
      name = `${baseName} ${suffix}`
      suffix += 1
    }
    return name
  }

  const openEditor = (recipe: Recipe | null = null, duplicate = false) => {
    if (editorHistoryRef.current) return
    editorHistoryRef.current = true
    window.history.pushState({ ...window.history.state, bakersBuddyRecipeEditor: true }, '')
    setEditingRecipe(duplicate ? null : recipe)
    setDuplicateSource(duplicate ? recipe : null)
    setDuplicateName(duplicate && recipe ? getDuplicateName(recipe) : '')
    setWeightValue(recipe?.weight ?? '')
    setEditorError(null)
    setEditorOpen(true)
  }

  const closeEditor = () => {
    setEditorOpen(false)
    setEditorError(null)
    if (editorHistoryRef.current) {
      editorHistoryRef.current = false
      window.history.back()
    }
  }

  const saveRecipe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const flavourName = String(formData.get('flavour') || '').trim()
    const weight = stripForPrefix(String(formData.get('weight') || ''))
    const ingredients = String(formData.get('ingredients') || '').trim()
    const bakingNotes = String(formData.get('bakingNotes') || '').trim()
    if (!flavourName || !weight || !ingredients) {
      setEditorError('Add a flavour, weight, and ingredients to save this recipe.')
      return
    }
    const duplicate = recipes.find((recipe) =>
      recipe.id !== editingRecipe?.id &&
      normalizeFlavourName(recipe.flavour_name) === normalizeFlavourName(flavourName),
    )
    if (duplicate) {
      setEditorError(`A recipe named "${duplicate.flavour_name}" already exists. Choose a different flavour name.`)
      return
    }

    setSaving(true)
    setEditorError(null)
    try {
      await onSave({
        flavour_name: flavourName,
        weight,
        ingredients,
        baking_notes: bakingNotes,
      }, editingRecipe?.id)
      closeEditor()
    } catch (saveError) {
      setEditorError(saveError instanceof Error ? saveError.message : 'Unable to save recipe.')
    } finally {
      setSaving(false)
    }
  }

  const selectedRecipe = recipes.find((recipe) => recipe.id === selectedRecipeId) ?? null
  const closeDetails = () => {
    setSelectedRecipeId(null)
    setDeleteConfirmOpen(false)
    setDeleteError(null)
  }

  const confirmDelete = async () => {
    if (!selectedRecipe) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await onDelete(selectedRecipe)
      closeDetails()
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete recipe.')
    } finally {
      setDeleting(false)
    }
  }

  const query = search.trim().toLocaleLowerCase()
  const filteredRecipes = recipes.filter((recipe) =>
    !query ||
    recipe.flavour_name.toLocaleLowerCase().includes(query) ||
    recipe.weight.toLocaleLowerCase().includes(query) ||
    recipe.ingredients.toLocaleLowerCase().includes(query) ||
    recipe.baking_notes.toLocaleLowerCase().includes(query),
  )

  return <section className="min-h-0 flex-1">
    <div className="mb-4 flex items-center justify-between gap-2">
      {selectedRecipe
        ? <span className="w-10 shrink-0" aria-hidden="true" />
        : <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-stone-200 bg-white px-3 text-xs font-bold text-stone-700">
            <ArrowLeft size={15} />Orders
          </button>}
      <h3 className="min-w-0 flex-1 truncate text-center text-base font-black text-stone-900">{selectedRecipe ? 'Recipe Details' : 'My Recipes'}</h3>
      {selectedRecipe
        ? <button type="button" onClick={closeDetails} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-stone-200 bg-white text-stone-700" aria-label="Close recipe details" title="Close">
            <X size={18} />
          </button>
        : <button type="button" onClick={() => openEditor()} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-orange-600 px-3 text-xs font-bold text-white"><Plus size={15} />Recipe</button>}
    </div>

    {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}

    {selectedRecipe ? <article className="space-y-3 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 text-lg font-black text-stone-900">{selectedRecipe.flavour_name}</h4>
        <span className="shrink-0 rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-orange-800">For {selectedRecipe.weight}</span>
      </div>
      <p className="text-xs font-medium text-stone-600">
        Measurement is for <span className="font-bold text-red-600">&ldquo;{selectedRecipe.weight}&rdquo;</span>.
      </p>
      <section className="rounded-xl bg-stone-50 p-3">
        <h5 className="mb-1.5 text-xs font-black uppercase tracking-wide text-stone-700">Ingredients</h5>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-stone-800">{selectedRecipe.ingredients}</p>
      </section>
      <section className="rounded-xl bg-stone-50 p-3">
        <h5 className="mb-1.5 text-xs font-black uppercase tracking-wide text-stone-700">Instructions</h5>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-stone-800">{selectedRecipe.baking_notes || 'No baking or prep notes saved.'}</p>
      </section>
      {deleteError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{deleteError}</p>}
      <div className="grid grid-cols-3 gap-2 pt-1">
        <button type="button" onClick={() => openEditor(selectedRecipe, true)} aria-label="Duplicate recipe" title="Duplicate recipe" className="tap inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-800"><Copy size={18} /></button>
        <button type="button" onClick={() => openEditor(selectedRecipe)} aria-label="Edit recipe" title="Edit recipe" className="tap inline-flex items-center justify-center rounded-xl bg-orange-600 text-white"><Pencil size={18} /></button>
        <button type="button" onClick={() => setDeleteConfirmOpen(true)} aria-label="Delete recipe" title="Delete recipe" className="tap inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700"><Trash2 size={18} /></button>
      </div>
    </article> : <>
      <label className="relative mb-3 block">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={16} aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search flavour or ingredient" className="tap w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-orange-400" />
      </label>
      {loading ? <p className="py-8 text-center text-sm font-semibold text-stone-500">Loading recipes…</p>
        : filteredRecipes.length > 0 ? <div className="space-y-2">
          {filteredRecipes.map((recipe) => <button key={recipe.id} type="button" onClick={() => { setSelectedRecipeId(recipe.id); setDeleteConfirmOpen(false); setDeleteError(null) }} className="tap flex w-full items-center justify-between gap-3 rounded-2xl border border-orange-100 bg-white px-4 py-3 text-left shadow-sm">
            <span className="min-w-0 truncate text-base font-black text-stone-900">{recipe.flavour_name}</span>
            <ChevronRight className="shrink-0 text-stone-400" size={18} />
          </button>)}
        </div> : <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-10 text-center">
          <p className="font-black text-stone-800">{recipes.length ? 'No matching recipes' : 'No recipes yet'}</p>
          <p className="mt-1 text-sm text-stone-500">{recipes.length ? 'Try another flavour or ingredient.' : 'Add a recipe to keep your measurements handy.'}</p>
          {!recipes.length && <button type="button" onClick={() => openEditor()} className="tap mt-4 rounded-xl bg-orange-600 px-4 font-bold text-white">Add your first recipe</button>}
        </div>}
    </>}

    {deleteConfirmOpen && selectedRecipe && <div className="fixed inset-0 z-[95] flex items-end justify-center bg-stone-950/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="delete-recipe-title" onClick={() => { if (!deleting) setDeleteConfirmOpen(false) }}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <h4 id="delete-recipe-title" className="text-lg font-black text-stone-900">Delete {selectedRecipe.flavour_name}?</h4>
        <p className="mt-2 text-sm text-stone-600">This recipe will be permanently removed from your Recipe Book.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" disabled={deleting} onClick={() => setDeleteConfirmOpen(false)} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700 disabled:opacity-60">Cancel</button>
          <button type="button" disabled={deleting} onClick={() => void confirmDelete()} className="tap rounded-xl bg-red-600 px-3 font-bold text-white disabled:opacity-60">{deleting ? 'Deleting…' : 'Delete'}</button>
        </div>
      </div>
    </div>}

    {editorOpen && <div className="fixed inset-0 z-[90] flex items-end justify-center bg-stone-950/60 p-2 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="recipe-editor-title" onClick={closeEditor}>
      <div className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] shadow-2xl sm:rounded-3xl sm:p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h4 id="recipe-editor-title" className="text-lg font-black text-stone-900">{editingRecipe ? 'Edit Recipe' : duplicateSource ? 'Duplicate Recipe' : 'New Recipe'}</h4>
            <p className="mt-0.5 text-xs text-stone-500">{duplicateSource ? `Copied from ${duplicateSource.flavour_name}. Save it as a new recipe.` : 'Measurements are saved for this weight only.'}</p>
          </div>
          <button type="button" onClick={closeEditor} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-600" aria-label="Close recipe editor"><X size={18} /></button>
        </div>
        <form onSubmit={(event) => void saveRecipe(event)} className="space-y-3">
          <label className="block text-sm font-bold text-stone-700">Flavour Name <span className="text-red-600">*</span>
            <input ref={flavourRef} name="flavour" required defaultValue={editingRecipe?.flavour_name ?? duplicateName} placeholder="Chocolate truffle" className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3 outline-none focus:border-orange-400" />
          </label>
          <label className="block text-sm font-bold text-stone-700">Weight <span className="text-red-600">*</span>
            <input name="weight" required value={weightValue} onChange={(event) => setWeightValue(event.target.value)} placeholder="500g" className="tap mt-1 w-full rounded-xl border-2 border-stone-200 px-3 outline-none focus:border-orange-400" />
            {stripForPrefix(weightValue) && <span className="mt-1.5 inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-extrabold text-orange-800">For {stripForPrefix(weightValue)}</span>}
          </label>
          <label className="block text-sm font-bold text-stone-700">Ingredients <span className="text-red-600">*</span>
            <textarea name="ingredients" required rows={4} defaultValue={editingRecipe?.ingredients ?? duplicateSource?.ingredients ?? ''} placeholder="List ingredients and quantities for this weight…" className="mt-1 w-full rounded-xl border-2 border-stone-200 p-3 text-sm outline-none focus:border-orange-400" />
          </label>
          <label className="block text-sm font-bold text-stone-700">Baking / Prep Notes
            <textarea name="bakingNotes" rows={3} defaultValue={editingRecipe?.baking_notes ?? duplicateSource?.baking_notes ?? ''} placeholder="Baking temperature, timing, or preparation steps…" className="mt-1 w-full rounded-xl border-2 border-stone-200 p-3 text-sm outline-none focus:border-orange-400" />
          </label>
          {editorError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{editorError}</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={closeEditor} className="tap rounded-xl border border-stone-300 bg-white px-3 font-bold text-stone-700">Cancel</button>
            <button type="submit" disabled={saving} className="tap rounded-xl bg-orange-600 px-3 font-extrabold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save Recipe'}</button>
          </div>
        </form>
      </div>
    </div>}
  </section>
}
