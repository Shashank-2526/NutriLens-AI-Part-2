import { Filter, Globe2, RefreshCw, ShieldAlert, Utensils } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import dishIdli from '../assets/dish-idli.jpg'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  generateRecommendations,
  submitRecommendationFeedback,
} from '../services/nutriDataService'
import type { CuisineRegion, RecommendationResponse } from '../types/api'
import { getFoodImage } from '../utils/foodImages'

const CUISINE_FILTERS: Array<{ value: CuisineRegion | 'All'; label: string }> = [
  { value: 'Indian', label: 'Indian' },
  { value: 'Western', label: 'Western' },
  { value: 'European', label: 'European' },
  { value: 'American', label: 'American' },
  { value: 'All', label: 'All Cuisines' },
]

const DIETARY_FILTERS = [
  { value: '', label: 'Profile Default' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'high-protein', label: 'High Protein' },
  { value: 'low-sugar', label: 'Low Sugar' },
  { value: 'gluten-free', label: 'Gluten-Free' },
]

export function RecommendationsPage() {
  const [selectedCuisine, setSelectedCuisine] = useState<CuisineRegion | 'All'>('Indian')
  const [selectedFilter, setSelectedFilter] = useState('')
  const [data, setData] = useState<RecommendationResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)

  async function loadRecommendations(
    filterValue: string,
    cuisineValue: CuisineRegion | 'All',
  ) {
    setLoading(true)
    setError(null)
    try {
      const result = await generateRecommendations(
        filterValue || undefined,
        cuisineValue,
      )
      setData(result)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load recommendations.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRecommendations(selectedFilter, selectedCuisine)
  }, [selectedFilter, selectedCuisine])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow-label">FOOD DISCOVERY</span>
          <h1 className="font-serif-display mt-1 text-3xl text-heading">
            A little goodness on your plate
          </h1>
        </div>
        <Link to="/meal-planner" className="btn-secondary-cream">
          Open meal planner →
        </Link>
      </div>

      <section className="panel grid items-center gap-6 overflow-hidden bg-sage-bg/70 p-6 sm:grid-cols-12">
        <div className="space-y-2 sm:col-span-8">
          <span className="eyebrow-label">THE NUTRILENS TABLE</span>
          <h2 className="font-serif-display text-2xl text-heading sm:text-3xl">
            Eat well. Make it yours.
          </h2>
          <p className="text-xs leading-relaxed text-muted sm:text-sm">
            Every recommendation is filtered against your saved allergies and
            ranked for protein, dietary fiber, and balanced nutrition.
          </p>
        </div>
        <div className="sm:col-span-4">
          <img
            src={dishIdli}
            alt="Steamed Idli with Sambar"
            className="h-32 w-full rounded-xl object-cover shadow-sm"
          />
        </div>
      </section>

      <Card>
        <CardHeader
          title="Allergy-Aware Food Recommendations"
          subtitle="Deterministic filtering excludes conflicting allergens before ranking suitability"
          action={
            <button
              type="button"
              onClick={() =>
                void loadRecommendations(selectedFilter, selectedCuisine)
              }
              className="btn-secondary-cream min-h-0 px-3 py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          }
        />
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cuisine:</span>
            </span>
            {CUISINE_FILTERS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setSelectedCuisine(c.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-all duration-200 ${
                  selectedCuisine === c.value
                    ? 'bg-green text-white shadow-xs'
                    : 'border border-line bg-subtle text-heading hover:bg-sage-bg/60'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dietary filter:</span>
            </span>
            {DIETARY_FILTERS.map((f) => (
              <button
                key={f.value || 'default'}
                type="button"
                onClick={() => setSelectedFilter(f.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  selectedFilter === f.value
                    ? 'bg-sage-ink text-white'
                    : 'border border-line bg-subtle text-heading hover:bg-sage-bg/50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {data ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <ShieldAlert className="h-4 w-4 text-sage-ink" aria-hidden="true" />
              <span>
                Excluded allergens:{' '}
                <strong className="text-heading">
                  {data.excludedAllergies.length > 0
                    ? data.excludedAllergies.join(', ')
                    : 'None configured'}
                </strong>
              </span>
            </div>
          ) : null}
        </CardBody>
      </Card>

      {loading ? (
        <StatePanel
          variant="loading"
          title="Computing allergy-safe recommendations"
          description="Filtering out allergens and ranking foods against your nutrition goals."
        />
      ) : error ? (
        <StatePanel
          variant="error"
          title="Could not load recommendations"
          description={error}
        />
      ) : !data || data.items.length === 0 ? (
        <StatePanel
          variant="empty"
          title="No matching foods"
          description="No items matched both your allergy exclusions and active cuisine/dietary filter. Try selecting All Cuisines or Profile Default."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((item) => (
            <Card
              key={item.foodId}
              className="panel-interactive group flex flex-col justify-between overflow-hidden"
            >
              <div className="relative h-44 w-full overflow-hidden bg-subtle">
                <img
                  src={getFoodImage(item.foodId, item.name)}
                  alt={item.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <StatusBadge tone="success">
                    {item.cuisine ?? 'Indian'}
                  </StatusBadge>
                  <StatusBadge tone="info">{item.category}</StatusBadge>
                </div>
                <span className="tabular-nums absolute right-3 bottom-3 rounded-full bg-black/70 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-xs">
                  Score {item.score}
                </span>
              </div>

              <CardBody className="flex flex-1 flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <h3 className="font-serif-display text-lg text-heading">
                    {item.name}
                  </h3>

                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-subtle p-2.5 text-center text-xs">
                    <div>
                      <p className="text-muted">Calories</p>
                      <p className="tabular-nums font-semibold text-heading">
                        {item.calories}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Protein</p>
                      <p className="tabular-nums font-semibold text-heading">
                        {item.proteinG} g
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">Fiber</p>
                      <p className="tabular-nums font-semibold text-heading">
                        {item.fiberG} g
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-heading">
                    {item.reason}
                  </p>
                  {item.aiExplanation ? (
                    <p className="text-xs leading-relaxed text-muted">
                      {item.aiExplanation}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {item.dietaryTags.map((tag) => (
                      <StatusBadge key={tag} tone="neutral">
                        <Utensils className="h-3 w-3" aria-hidden="true" />
                        <span>{tag}</span>
                      </StatusBadge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs">
                    <span className="text-muted">Helpful pick?</span>
                    {feedbackSent[item.foodId] !== undefined ? (
                      <StatusBadge tone="success">Saved</StatusBadge>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void submitRecommendationFeedback({
                              foodId: item.foodId,
                              foodName: item.name,
                              helpful: true,
                            })
                            setFeedbackSent((prev) => ({
                              ...prev,
                              [item.foodId]: true,
                            }))
                          }}
                          className="rounded-lg border border-line px-2 py-0.5 text-[11px] font-medium text-heading hover:bg-sage-bg"
                        >
                          Helpful
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void submitRecommendationFeedback({
                              foodId: item.foodId,
                              foodName: item.name,
                              helpful: false,
                            })
                            setFeedbackSent((prev) => ({
                              ...prev,
                              [item.foodId]: false,
                            }))
                          }}
                          className="rounded-lg border border-line px-2 py-0.5 text-[11px] font-medium text-heading hover:bg-danger-bg"
                        >
                          Skip
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
