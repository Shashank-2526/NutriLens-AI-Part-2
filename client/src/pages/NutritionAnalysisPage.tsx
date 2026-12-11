import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import { fetchHealthProfile, saveHealthProfile } from '../services/nutriDataService'
import type { ActivityLevel, HealthProfile } from '../types/api'
import { calculateBmiValue } from '../utils/healthCalculations'

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

export function NutritionAnalysisPage() {
  const [profile, setProfile] = useState<HealthProfile | null>(null)
  const [heightCm, setHeightCm] = useState(170)
  const [weightKg, setWeightKg] = useState(68)
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate')
  const [goal, setGoal] = useState('Balanced wellness')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const p = await fetchHealthProfile()
        if (!active) return
        setProfile(p)
        if (p.heightCm) setHeightCm(p.heightCm)
        if (p.weightKg) setWeightKg(p.weightKg)
        setActivityLevel(p.activityLevel)
        if (p.healthGoals[0]) setGoal(p.healthGoals[0])
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <StatePanel
        variant="loading"
        title="Loading Nutrition Analysis"
        description="Computing your metabolic targets and BMI screening gauge."
      />
    )
  }

  const bmiInfo = calculateBmiValue(heightCm, weightKg)
  const age = profile?.age ?? 25
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5
  const tdee = Math.round(bmr * (ACTIVITY_MULTIPLIER[activityLevel] ?? 1.55))
  const proteinG = Math.round((tdee * 0.19) / 4)
  const carbsG = Math.round((tdee * 0.52) / 4)
  const fatG = Math.round((tdee * 0.29) / 9)
  const fiberG = Math.max(25, Math.round((tdee / 1000) * 14))

  const bmiMarkerPct = Math.max(
    4,
    Math.min(96, ((bmiInfo.bmi - 14) / (36 - 14)) * 100),
  )
  const ringCircumference = 2 * Math.PI * 43
  const ringOffset =
    ringCircumference * (1 - Math.min(1, Math.max(0.1, bmiInfo.bmi / 40)))

  async function handleSaveToProfile() {
    if (!profile) return
    setSaving(true)
    setSavedMsg(null)
    try {
      await saveHealthProfile({
        ...profile,
        heightCm,
        weightKg,
        activityLevel,
        healthGoals: goal.trim() ? [goal.trim()] : profile.healthGoals,
      })
      setSavedMsg('Saved to your health profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow-label">METABOLIC &amp; MACRO INSIGHTS</span>
        <h1 className="font-serif-display mt-1 text-3xl text-heading">
          Nutrition Analysis
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Make it personal"
            subtitle="Adjust parameters for live metabolic & BMI preview"
          />
          <CardBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-heading">
                  Height (cm)
                </label>
                <input
                  type="number"
                  min={80}
                  max={250}
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value) || 170)}
                  className="mt-1 w-full rounded-lg border border-line bg-subtle px-3 py-2 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-heading">
                  Weight (kg)
                </label>
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value) || 68)}
                  className="mt-1 w-full rounded-lg border border-line bg-subtle px-3 py-2 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-heading">
                  Activity Level
                </label>
                <select
                  value={activityLevel}
                  onChange={(e) =>
                    setActivityLevel(e.target.value as ActivityLevel)
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-subtle px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="sedentary">Sedentary</option>
                  <option value="light">Light</option>
                  <option value="moderate">Moderate</option>
                  <option value="active">Active</option>
                  <option value="very_active">Very Active</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-heading">
                  Primary Goal
                </label>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-subtle px-3 py-2 text-sm focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveToProfile()}
                className="btn-primary-forest"
              >
                {saving ? 'Saving...' : 'Save to profile →'}
              </button>
              {savedMsg ? (
                <span className="text-xs font-medium text-sage-ink">
                  {savedMsg}
                </span>
              ) : null}
            </div>
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Body mass index"
            subtitle={`Estimated from ${heightCm} cm & ${weightKg} kg`}
            action={<StatusBadge tone="success">{bmiInfo.category}</StatusBadge>}
          />
          <CardBody className="flex flex-col items-center space-y-4">
            <div className="relative h-32 w-32">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="43"
                  fill="none"
                  stroke="var(--color-line)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="43"
                  fill="none"
                  stroke="#355e45"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-serif-display tabular-nums text-2xl text-heading">
                  {bmiInfo.bmi.toFixed(1)}
                </span>
                <span className="text-[10px] font-semibold tracking-wider text-muted uppercase">
                  BMI
                </span>
              </div>
            </div>

            <div className="w-full space-y-1.5">
              <div className="relative flex h-2.5 w-full overflow-hidden rounded-full">
                <div className="w-1/4 bg-sky-accent/50" />
                <div className="w-1/4 bg-green" />
                <div className="w-1/4 bg-sand-accent" />
                <div className="w-1/4 bg-clay-ink" />
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-heading shadow"
                  style={{ left: `${bmiMarkerPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-muted">
                <span>&lt;18.5</span>
                <span>18.5–24.9</span>
                <span>25–29.9</span>
                <span>30+</span>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Daily nutrition targets"
            subtitle="Balanced macro targets based on your activity & goal"
          />
          <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Energy', val: `${tdee}`, unit: 'kcal' },
              { label: 'Protein 19%', val: `${proteinG}g`, unit: 'daily' },
              { label: 'Carbs 52%', val: `${carbsG}g`, unit: 'daily' },
              { label: 'Fats 29%', val: `${fatG}g`, unit: 'daily' },
              { label: 'Fibre', val: `${fiberG}g`, unit: 'daily' },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-line bg-subtle p-3 text-center"
              >
                <p className="text-[11px] text-muted">{m.label}</p>
                <p className="font-serif-display tabular-nums mt-1 text-xl text-heading">
                  {m.val}
                </p>
                <p className="text-[10px] text-muted">{m.unit}</p>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Macronutrient breakdown"
            subtitle="Recommended daily energy split"
          />
          <CardBody className="flex items-center justify-around gap-4">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#3f664b"
                  strokeWidth="12"
                  strokeDasharray="45 200"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#d6a34a"
                  strokeWidth="12"
                  strokeDasharray="124 200"
                  strokeDashoffset="-45"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#8e513d"
                  strokeWidth="12"
                  strokeDasharray="69 200"
                  strokeDashoffset="-169"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-center text-[10px] font-semibold text-heading">
                Macro
                <br />
                Split
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <p className="flex items-center gap-2 text-heading">
                <span className="h-2.5 w-2.5 rounded-full bg-sage-ink" />
                Protein (19% · {proteinG}g)
              </p>
              <p className="flex items-center gap-2 text-heading">
                <span className="h-2.5 w-2.5 rounded-full bg-sand-accent" />
                Carbs (52% · {carbsG}g)
              </p>
              <p className="flex items-center gap-2 text-heading">
                <span className="h-2.5 w-2.5 rounded-full bg-clay-ink" />
                Fats (29% · {fatG}g)
              </p>
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader title="What to have less often" />
          <CardBody className="space-y-2 text-xs text-muted">
            <p>
              • Added-sugar beverages &amp; ultra-processed snacks with palm oil
              or maltodextrin.
            </p>
            <p>
              • High-sodium packaged foods (&gt; 400 mg sodium per serving).
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Next step" />
          <CardBody className="flex items-center justify-between gap-3 text-xs">
            <span className="text-muted">
              Scan packaged foods or generate an allergy-safe Indian meal plan.
            </span>
            <Link to="/meal-planner" className="btn-primary-forest shrink-0">
              Meal Planner
            </Link>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
