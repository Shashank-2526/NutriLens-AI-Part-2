import {
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Loader2,
  Pencil,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  deleteMealPlan,
  editMealSlot,
  generateMealPlan,
  listMealPlans,
  swapMealSlot,
  toggleGroceryItem,
  updateMealPlan,
} from '../services/nutriDataService'
import type { CuisineRegion, MealPlan, MealSlotKey } from '../types/api'
import { getFoodImage } from '../utils/foodImages'
import { formatShortDate } from '../utils/healthCalculations'

const CUISINES: CuisineRegion[] = ['Indian', 'Western', 'European', 'American']

const SLOT_LABELS: Array<{ key: MealSlotKey; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snacks', label: 'Snacks' },
]

function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function MealPlannerPage() {
  const [plans, setPlans] = useState<MealPlan[]>([])
  const [activePlan, setActivePlan] = useState<MealPlan | null>(null)
  const [selectedCuisine, setSelectedCuisine] = useState<CuisineRegion>('Indian')
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() =>
    toDateKey(new Date()),
  )
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date())

  const [editingSlot, setEditingSlot] = useState<MealSlotKey | null>(null)
  const [editName, setEditName] = useState('')
  const [editCalories, setEditCalories] = useState('')
  const [editIngredients, setEditIngredients] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const [editingPlanId, setEditingPlanId] = useState<string | null>(null)
  const [editPlanTitle, setEditPlanTitle] = useState('')
  const [editPlanDateKey, setEditPlanDateKey] = useState('')
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [swappingSlot, setSwappingSlot] = useState<MealSlotKey | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await listMealPlans()
        if (!active) return
        setPlans(data)
        if (data.length > 0) {
          setActivePlan(data[0])
          if (data[0].cuisine) setSelectedCuisine(data[0].cuisine)
          if (data[0].dateKey) setSelectedDateKey(data[0].dateKey)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load meal plans.',
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  const plannedDatesSet = useMemo(() => {
    const s = new Set<string>()
    for (const p of plans) {
      s.add(p.dateKey ?? p.createdAt.slice(0, 10))
    }
    return s
  }, [plans])

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear()
    const month = calendarMonth.getMonth()
    const firstDay = new Date(year, month, 1)
    const startWeekday = firstDay.getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<{ dateKey: string; day: number } | null> = []
    for (let i = 0; i < startWeekday; i += 1) cells.push(null)
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(year, month, d)
      cells.push({ dateKey: toDateKey(dt), day: d })
    }
    return cells
  }, [calendarMonth])

  function handleSelectDate(dateKey: string) {
    setSelectedDateKey(dateKey)
    const match = plans.find(
      (p) => (p.dateKey ?? p.createdAt.slice(0, 10)) === dateKey,
    )
    if (match) {
      setActivePlan(match)
      if (match.cuisine) setSelectedCuisine(match.cuisine)
    }
  }

  async function handleSavePlanMeta(planId: string) {
    setError(null)
    try {
      const updated = await updateMealPlan(planId, {
        title: editPlanTitle.trim() || undefined,
        dateKey: editPlanDateKey || undefined,
      })
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      if (activePlan?.id === updated.id) {
        setActivePlan(updated)
        if (updated.dateKey) setSelectedDateKey(updated.dateKey)
      }
      setEditingPlanId(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update meal plan.',
      )
    }
  }

  async function handleDeletePlan(planId: string) {
    setError(null)
    setDeletingPlanId(planId)
    try {
      await deleteMealPlan(planId)
      setPlans((prev) => {
        const remaining = prev.filter((p) => p.id !== planId)
        if (activePlan?.id === planId) {
          setActivePlan(remaining[0] ?? null)
        }
        return remaining
      })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to delete meal plan.',
      )
    } finally {
      setDeletingPlanId(null)
    }
  }

  async function handleGenerate(cuisineOverride?: CuisineRegion) {
    const cuisine = cuisineOverride ?? selectedCuisine
    setError(null)
    setGenerating(true)
    try {
      const created = await generateMealPlan({
        dateKey: selectedDateKey,
        cuisine,
      })
      setPlans((prev) => [created, ...prev])
      setActivePlan(created)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to generate meal plan.',
      )
    } finally {
      setGenerating(false)
    }
  }

  async function handleSwap(slot: MealSlotKey) {
    if (!activePlan) return
    setError(null)
    setSwappingSlot(slot)
    try {
      const updated = await swapMealSlot(activePlan.id, slot)
      setActivePlan(updated)
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to swap meal.')
    } finally {
      setSwappingSlot(null)
    }
  }

  function startEditingSlot(slot: MealSlotKey) {
    if (!activePlan) return
    const meal = activePlan.meals[slot]
    setEditingSlot(slot)
    setEditName(meal.name)
    setEditCalories(String(meal.calories))
    setEditIngredients(meal.ingredients.join(', '))
  }

  async function saveSlotEdit(slot: MealSlotKey) {
    if (!activePlan) return
    setSavingEdit(true)
    setError(null)
    try {
      const updated = await editMealSlot(activePlan.id, {
        slot,
        name: editName.trim() || activePlan.meals[slot].name,
        calories: Number(editCalories) || activePlan.meals[slot].calories,
        ingredients: editIngredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      })
      setActivePlan(updated)
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      setEditingSlot(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save meal edit.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function handleToggleGrocery(index: number) {
    if (!activePlan) return
    try {
      const updated = await toggleGroceryItem(activePlan.id, index)
      setActivePlan(updated)
      setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update grocery item.',
      )
    }
  }

  if (loading) {
    return (
      <StatePanel
        variant="loading"
        title="Loading Meal Planner"
        description="Fetching your allergy-safe meal plans and grocery lists."
      />
    )
  }

  const todayKey = toDateKey(new Date())
  const monthLabel = calendarMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow-label">DAILY SCHEDULE</span>
          <h1 className="font-serif-display mt-1 text-3xl text-heading">
            Allergy-Safe Meal Planner &amp; Grocery List
          </h1>
          <p className="mt-1 text-xs text-muted">
            Choose your cuisine, pick any day from the calendar, edit meals
            inline, and sync your grocery list.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCalendarOpen((v) => !v)}
            className="btn-secondary-cream"
          >
            <CalendarDays className="h-4 w-4 text-green" />
            <span>{formatShortDate(`${selectedDateKey}T00:00:00`)}</span>
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="btn-primary-forest"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {generating ? 'Generating...' : `Generate ${selectedCuisine} Plan`}
            </span>
          </button>

          {calendarOpen ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
              onClick={() => setCalendarOpen(false)}
            >
              <div
                className="panel w-full max-w-sm p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalendarMonth(
                        (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                      )
                    }
                    className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-sage-bg"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-serif-display text-base text-heading">
                    {monthLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() =>
                        setCalendarMonth(
                          (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                        )
                      }
                      className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-sage-bg"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Close calendar"
                      onClick={() => setCalendarOpen(false)}
                      className="rounded-lg border border-line bg-subtle p-1.5 text-muted hover:text-heading"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <span key={d} className="py-1">
                      {d}
                    </span>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1 text-xs">
                  {calendarDays.map((cell, idx) => {
                    if (!cell) return <span key={`empty-${idx}`} />
                    const isSelected = cell.dateKey === selectedDateKey
                    const isToday = cell.dateKey === todayKey
                    const hasPlan = plannedDatesSet.has(cell.dateKey)
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => handleSelectDate(cell.dateKey)}
                        className={`relative flex h-9 flex-col items-center justify-center rounded-lg text-xs transition-colors ${
                          isSelected
                            ? 'bg-green font-semibold text-white'
                            : isToday
                              ? 'border border-green bg-sage-bg font-semibold text-sage-ink'
                              : 'text-heading hover:bg-subtle'
                        }`}
                      >
                        <span>{cell.day}</span>
                        {hasPlan ? (
                          <span
                            className={`h-1 w-1 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-green'
                            }`}
                          />
                        ) : null}
                      </button>
                    )
                  })}
                </div>

                <div className="mt-4 space-y-2 border-t border-line pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-heading">
                      Plans on {formatShortDate(`${selectedDateKey}T00:00:00`)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarOpen(false)
                        void handleGenerate()
                      }}
                      className="text-[11px] font-semibold text-green hover:underline"
                    >
                      + New Plan
                    </button>
                  </div>

                  {plans.filter(
                    (p) =>
                      (p.dateKey ?? p.createdAt.slice(0, 10)) ===
                      selectedDateKey,
                  ).length === 0 ? (
                    <p className="text-[11px] text-muted">
                      No plans saved for this date yet.
                    </p>
                  ) : (
                    <div className="max-h-36 space-y-1.5 overflow-y-auto">
                      {plans
                        .filter(
                          (p) =>
                            (p.dateKey ?? p.createdAt.slice(0, 10)) ===
                            selectedDateKey,
                        )
                        .map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActivePlan(p)
                                if (p.cuisine) setSelectedCuisine(p.cuisine)
                                setCalendarOpen(false)
                              }}
                              className="min-w-0 flex-1 truncate text-left font-medium text-heading hover:text-green"
                            >
                              {p.title} ({p.totalCalories} kcal)
                            </button>
                            <button
                              type="button"
                              title="Edit plan"
                              onClick={() => {
                                setEditingPlanId(p.id)
                                setEditPlanTitle(p.title)
                                setEditPlanDateKey(
                                  p.dateKey ?? p.createdAt.slice(0, 10),
                                )
                                setCalendarOpen(false)
                              }}
                              className="rounded p-1 text-muted hover:bg-sand-bg/60 hover:text-heading"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete plan"
                              disabled={deletingPlanId === p.id}
                              onClick={() => void handleDeletePlan(p.id)}
                              className="rounded p-1 text-muted hover:bg-danger-bg hover:text-danger-ink disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* CUISINE SELECTOR STRIP */}
      <div className="panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <Globe2 className="h-3.5 w-3.5 text-green" />
            <span>Cuisine style:</span>
          </span>
          {CUISINES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setSelectedCuisine(c)
                void handleGenerate(c)
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all duration-200 ${
                selectedCuisine === c
                  ? 'bg-green text-white shadow-xs'
                  : 'border border-line bg-subtle text-heading hover:bg-sage-bg/60'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-muted">
          Clicking a cuisine generates a fresh allergy-safe plan for{' '}
          <strong className="text-heading">
            {formatShortDate(`${selectedDateKey}T00:00:00`)}
          </strong>
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-danger-bg px-3.5 py-2.5 text-sm text-danger-ink">
          {error}
        </div>
      ) : null}

      {!activePlan ? (
        <StatePanel
          variant="empty"
          title="No meal plans yet"
          description="Select a cuisine above or click Generate Plan to create an allergy-safe Breakfast, Lunch, Dinner, and Snacks schedule with a synced grocery list."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card>
              <CardHeader
                title={activePlan.title}
                subtitle={`Scheduled ${formatShortDate(`${activePlan.dateKey ?? activePlan.createdAt.slice(0, 10)}T00:00:00`)} · Total ${activePlan.totalCalories} kcal`}
                action={
                  <StatusBadge tone="success">
                    {activePlan.cuisine ?? selectedCuisine} · Allergy-Safe
                  </StatusBadge>
                }
              />
              <CardBody className="grid gap-4 sm:grid-cols-2">
                {SLOT_LABELS.map(({ key, label }) => {
                  const meal = activePlan.meals[key]
                  const isSwapping = swappingSlot === key
                  const isEditing = editingSlot === key
                  return (
                    <div
                      key={key}
                      className="panel panel-interactive group flex flex-col justify-between overflow-hidden"
                    >
                      <div className="relative h-36 w-full overflow-hidden bg-subtle">
                        <img
                          src={getFoodImage(meal.foodId, meal.name)}
                          alt={meal.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute top-2.5 left-2.5">
                          <StatusBadge tone="info">{label}</StatusBadge>
                        </div>
                        <span className="tabular-nums absolute right-2.5 bottom-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs">
                          {meal.calories} kcal
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        {isEditing ? (
                          <div className="space-y-2 text-xs">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Meal name"
                              className="w-full rounded-lg border border-line bg-subtle px-2.5 py-1.5 font-medium text-heading focus:outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              max={5000}
                              value={editCalories}
                              onChange={(e) => setEditCalories(e.target.value)}
                              placeholder="Calories"
                              className="w-full rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-heading focus:outline-none"
                            />
                            <input
                              type="text"
                              value={editIngredients}
                              onChange={(e) => setEditIngredients(e.target.value)}
                              placeholder="Ingredients (comma-separated)"
                              className="w-full rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-heading focus:outline-none"
                            />
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void saveSlotEdit(key)}
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-green px-2.5 py-1.5 text-xs font-medium text-white hover:bg-green-deep"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{savingEdit ? 'Saving...' : 'Save'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSlot(null)}
                                className="inline-flex items-center justify-center rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-xs text-heading"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <p className="font-serif-display text-base text-heading">
                                {meal.name}
                              </p>
                              <p className="mt-1 text-xs text-muted">
                                P: {meal.proteinG}g · C: {meal.carbsG}g · F:{' '}
                                {meal.fatG}g
                              </p>
                              <p className="mt-1.5 line-clamp-2 text-[11px] text-muted">
                                {meal.ingredients.join(', ')}
                              </p>
                            </div>
                            <div className="mt-3 flex gap-2">
                              <button
                                type="button"
                                disabled={isSwapping}
                                onClick={() => void handleSwap(key)}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-subtle px-3 py-1.5 text-xs font-medium text-heading transition-colors hover:bg-sage-bg/60 disabled:opacity-60"
                              >
                                {isSwapping ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3.5 w-3.5" />
                                )}
                                <span>Swap</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditingSlot(key)}
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-line bg-subtle px-3 py-1.5 text-xs font-medium text-heading transition-colors hover:bg-sand-bg/60"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </CardBody>
            </Card>

            {plans.length > 0 ? (
              <Card>
                <CardHeader
                  title="Meal Plan History"
                  subtitle="Switch, edit, or delete previously generated plans"
                  action={
                    <button
                      type="button"
                      onClick={() => setCalendarOpen(true)}
                      title="Open full calendar"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-heading hover:bg-sage-bg"
                    >
                      <CalendarDays className="h-3.5 w-3.5 text-green" />
                      <span>Calendar</span>
                    </button>
                  }
                />
                <CardBody className="flex flex-wrap gap-2.5">
                  {plans.map((p) => {
                    const isEditingMeta = editingPlanId === p.id
                    if (isEditingMeta) {
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-green bg-subtle p-2 text-xs"
                        >
                          <input
                            type="text"
                            value={editPlanTitle}
                            onChange={(e) => setEditPlanTitle(e.target.value)}
                            placeholder="Plan title"
                            className="rounded-lg border border-line bg-[var(--color-editorial-surface)] px-2 py-1 text-xs text-heading focus:outline-none"
                          />
                          <input
                            type="date"
                            value={editPlanDateKey}
                            onChange={(e) => setEditPlanDateKey(e.target.value)}
                            className="rounded-lg border border-line bg-[var(--color-editorial-surface)] px-2 py-1 text-xs text-heading focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSavePlanMeta(p.id)}
                            className="rounded-lg bg-green px-2.5 py-1 font-medium text-white hover:bg-green-deep"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPlanId(null)}
                            className="rounded-lg border border-line px-2 py-1 text-muted hover:text-heading"
                          >
                            Cancel
                          </button>
                        </div>
                      )
                    }
                    return (
                      <div
                        key={p.id}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                          p.id === activePlan.id
                            ? 'border-green bg-sage-bg text-sage-ink'
                            : 'border-line bg-subtle text-heading hover:bg-sage-bg/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActivePlan(p)
                            if (p.dateKey) setSelectedDateKey(p.dateKey)
                            if (p.cuisine) setSelectedCuisine(p.cuisine)
                          }}
                          className="text-left"
                        >
                          {p.title} ({p.totalCalories} kcal)
                        </button>
                        <button
                          type="button"
                          title="Edit plan title or date"
                          onClick={() => {
                            setEditingPlanId(p.id)
                            setEditPlanTitle(p.title)
                            setEditPlanDateKey(
                              p.dateKey ?? p.createdAt.slice(0, 10),
                            )
                          }}
                          className="rounded p-0.5 text-muted hover:bg-sand-bg/60 hover:text-heading"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          title="Delete meal plan"
                          disabled={deletingPlanId === p.id}
                          onClick={() => void handleDeletePlan(p.id)}
                          className="rounded p-0.5 text-muted hover:bg-danger-bg hover:text-danger-ink disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )
                  })}
                </CardBody>
              </Card>
            ) : null}
          </div>

          <Card className="lg:col-span-4">
            <CardHeader
              title="Synced Grocery List"
              subtitle="Ingredients for your selected meals (auto-updates on edit or swap)"
              action={<ShoppingBasket className="h-4 w-4 text-green" />}
            />
            <CardBody>
              <ul className="space-y-2">
                {activePlan.groceryList.map((g, idx) => (
                  <li key={`${g.item}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => void handleToggleGrocery(idx)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-subtle px-3 py-2 text-left text-xs transition-colors hover:bg-sage-bg/40"
                    >
                      {g.checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-green" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-muted" />
                      )}
                      <span
                        className={
                          g.checked
                            ? 'text-muted line-through'
                            : 'font-medium text-heading'
                        }
                      >
                        {g.item}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  )
}
