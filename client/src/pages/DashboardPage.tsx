import {
  Activity,
  ArrowRight,
  BotMessageSquare,
  Calendar,
  Droplets,
  FileText,
  Flame,
  Minus,
  Plus,
  RefreshCw,
  Scale,
  ScanLine,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import dishSalad from '../assets/dish-salad.jpg'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import {
  fetchFeedbackSummary,
  fetchHealthProfile,
  fetchTrackingTrends,
  generateRecommendations,
  type FeedbackSummary,
} from '../services/nutriDataService'
import type {
  HealthProfile,
  RecommendedFood,
  TrackingTrends,
} from '../types/api'
import {
  calculateBmiValue,
  formatShortDate,
} from '../utils/healthCalculations'

export function DashboardPage() {
  const { user } = useAuth()
  const [range, setRange] = useState<'30d' | '90d' | 'all'>('all')
  const [profile, setProfile] = useState<HealthProfile | null>(null)
  const [trends, setTrends] = useState<TrackingTrends | null>(null)
  const [foods, setFoods] = useState<RecommendedFood[]>([])
  const [feedbackSummary, setFeedbackSummary] = useState<FeedbackSummary | null>(
    null,
  )
  const [hydrationGlasses, setHydrationGlasses] = useState(5)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function loadDashboard(selectedRange: '30d' | '90d' | 'all') {
    setLoading(true)
    setError(null)
    try {
      const [profileData, trendsData, recData, fbData] = await Promise.all([
        fetchHealthProfile(),
        fetchTrackingTrends(selectedRange),
        generateRecommendations(),
        fetchFeedbackSummary().catch(() => null),
      ])
      setProfile(profileData)
      setTrends(trendsData)
      setFoods(recData.items)
      setFeedbackSummary(fbData)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load dashboard data.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard(range)
  }, [range])

  if (loading) {
    return (
      <StatePanel
        variant="loading"
        title="Loading your wellness overview"
        description="Fetching your health profile, BMI trends, scans, and lab insights."
      />
    )
  }

  if (error || !profile || !trends) {
    return (
      <StatePanel
        variant="error"
        title="Unable to load dashboard"
        description={error ?? 'Please try again.'}
        action={
          <button
            type="button"
            onClick={() => void loadDashboard(range)}
            className="btn-primary-forest"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        }
      />
    )
  }

  const firstName = user?.name?.split(' ')[0] ?? 'there'
  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })

  const bmiInfo =
    profile.heightCm && profile.weightKg
      ? calculateBmiValue(profile.heightCm, profile.weightKg)
      : null
  const bmiMarkerPct = bmiInfo
    ? Math.max(4, Math.min(96, ((bmiInfo.bmi - 14) / (36 - 14)) * 100))
    : 45

  const completenessFields = [
    profile.age,
    profile.heightCm,
    profile.weightKg,
    profile.dietaryPreferences.length > 0 ? true : null,
    profile.healthGoals.length > 0 ? true : null,
  ]
  const profileCompleteness = Math.round(
    (completenessFields.filter(Boolean).length / completenessFields.length) * 100,
  )

  const recentScans = trends.recentScans.slice(0, 2)
  const latestReport = trends.recentReports[0] ?? null
  const outOfRangeCount = latestReport
    ? latestReport.markers.filter((m) => m.uncertain).length
    : 0

  const chartData = trends.weightHistory.map((pt) => ({
    date: formatShortDate(pt.date),
    weightKg: pt.weightKg,
    bmi: pt.bmi,
  }))

  const hydrationL = (hydrationGlasses * 0.25).toFixed(2)
  const hydrationPct = Math.min(100, Math.round((hydrationGlasses / 8) * 100))

  return (
    <div className="space-y-7">
      {/* GREETING HEADER */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label">YOUR WELLNESS OVERVIEW</span>
          <h1 className="font-serif-display mt-1.5 text-3xl text-heading sm:text-4xl">
            Good day, {firstName}.
          </h1>
          <p className="mt-1 text-sm text-muted">
            Let&apos;s make healthier, informed choices today.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-[var(--color-editorial-surface)] px-3.5 py-1.5 text-xs font-medium text-heading shadow-2xs">
          <Calendar className="h-3.5 w-3.5 text-green" />
          <span>{todayStr}</span>
        </div>
      </section>

      {/* HERO BANNER */}
      <section className="overflow-hidden rounded-2xl bg-hero-green text-white shadow-lg">
        <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase backdrop-blur-xs">
              THE DAILY NOURISH
            </span>
            <h2 className="font-serif-display text-3xl leading-tight sm:text-4xl">
              Small choices. Big nourishment.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-white/85">
              Scan packaged food labels with multi-image quality checks, track
              clinical biomarkers, and plan allergy-safe Indian meals.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/analysis"
                className="inline-flex items-center gap-2 rounded-lg bg-[#f8f7f2] px-4 py-2.5 text-sm font-semibold text-[#282828] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white"
              >
                <span>Explore my insights</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/nutriscan"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xs transition-all duration-200 hover:bg-white/20"
              >
                <ScanLine className="h-4 w-4" />
                <span>Scan a Food Label</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-black/20">
              <img
                src={dishSalad}
                alt="The Harvest Bowl"
                className="h-48 w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:h-56"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4">
                <p className="text-[10px] font-semibold tracking-[0.12em] text-white/80 uppercase">
                  THE HARVEST BOWL
                </p>
                <p className="font-serif-display text-base text-white">
                  Balanced protein, fiber &amp; micronutrients
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* YOUR HEALTH AT A GLANCE */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-2xl text-heading">
            Your health at a glance
          </h2>
          <Link to="/meal-planner" className="btn-secondary-cream">
            Plan today&apos;s meals →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* KPI 1: Quick Scan & Nutrition */}
          <div className="panel panel-interactive flex flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-heading">
                <Flame className="h-4 w-4 text-sand-accent" />
                Scanned Products
              </span>
              <span className="rounded-full bg-sand-bg px-2.5 py-0.5 text-[11px] font-semibold text-sand-ink">
                {trends.recentScans.length} saved
              </span>
            </div>
            <div className="my-4">
              <p className="font-serif-display tabular-nums text-3xl text-heading">
                {trends.recentScans.filter((s) => s.status === 'confirmed').length}
                <span className="ml-1.5 font-sans text-xs font-normal text-muted">
                  confirmed labels
                </span>
              </p>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-sand-accent transition-all duration-500"
                  style={{
                    width: `${
                      trends.recentScans.length > 0
                        ? Math.round(
                            (trends.recentScans.filter(
                              (s) => s.status === 'confirmed',
                            ).length /
                              trends.recentScans.length) *
                              100,
                          )
                        : 25
                    }%`,
                  }}
                />
              </div>
            </div>
            <Link
              to="/nutriscan"
              className="text-xs font-semibold text-green hover:underline"
            >
              Open NutriScan AI →
            </Link>
          </div>

          {/* KPI 2: BMI Overview */}
          <div className="panel panel-interactive flex flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-heading">
                <Scale className="h-4 w-4 text-green" />
                BMI Overview
              </span>
              <StatusBadge tone="success">
                {bmiInfo ? bmiInfo.category : 'Not set'}
              </StatusBadge>
            </div>
            <div className="my-4">
              <p className="text-xs text-muted">
                {profile.heightCm ?? '—'} cm · {profile.weightKg ?? '—'} kg
              </p>
              <p className="font-serif-display tabular-nums mt-1 text-3xl text-heading">
                {bmiInfo ? bmiInfo.bmi.toFixed(1) : '—'}{' '}
                <span className="font-sans text-xs font-normal text-muted">
                  kg/m²
                </span>
              </p>
              <div className="relative mt-3 flex h-2 w-full overflow-hidden rounded-full">
                <div className="w-1/4 bg-sky-accent/50" />
                <div className="w-1/4 bg-green" />
                <div className="w-1/4 bg-sand-accent" />
                <div className="w-1/4 bg-clay-ink" />
                <span
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-heading shadow"
                  style={{ left: `${bmiMarkerPct}%` }}
                />
              </div>
            </div>
            <Link
              to="/analysis"
              className="text-xs font-semibold text-green hover:underline"
            >
              View metabolic gauge →
            </Link>
          </div>

          {/* KPI 3: Health Profile */}
          <div className="panel panel-interactive flex flex-col justify-between p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-heading">
                <UserRound className="h-4 w-4 text-sage-ink" />
                Health Profile
              </span>
              <Link
                to="/profile"
                className="text-xs font-semibold text-green hover:underline"
              >
                Edit →
              </Link>
            </div>
            <div className="my-4">
              <p className="truncate text-xs font-medium text-heading">
                {profile.dietaryPreferences.join(', ') || 'Balanced diet'}
              </p>
              <p className="font-serif-display tabular-nums mt-1 text-3xl text-heading">
                {profileCompleteness}%{' '}
                <span className="font-sans text-xs font-normal text-muted">
                  complete
                </span>
              </p>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-green transition-all duration-500"
                  style={{ width: `${profileCompleteness}%` }}
                />
              </div>
            </div>
            <p className="truncate text-xs text-muted">
              Goal: {profile.healthGoals[0] ?? 'General wellness'}
            </p>
          </div>
        </div>

        {/* HYDRATION & MACRO BALANCE STRIP */}
        <div className="panel grid items-center gap-4 p-5 lg:grid-cols-12">
          <div className="flex items-center justify-between gap-4 lg:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage-bg text-sage-ink">
                <Droplets className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-heading">
                  Daily Hydration
                </p>
                <p className="tabular-nums text-xs text-muted">
                  {hydrationGlasses} / 8 glasses ({hydrationL} L)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease water glasses"
                onClick={() => setHydrationGlasses((g) => Math.max(0, g - 1))}
                className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-sage-bg"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Increase water glasses"
                onClick={() => setHydrationGlasses((g) => Math.min(16, g + 1))}
                className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-sage-bg"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 lg:col-span-7">
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-muted">Allergies Tracked</span>
                <span className="font-semibold text-heading">
                  {profile.allergies.length}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-subtle">
                <div className="h-full w-4/5 rounded-full bg-green" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-muted">Lab Reports</span>
                <span className="font-semibold text-heading">
                  {trends.recentReports.length}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-subtle">
                <div className="h-full w-3/5 rounded-full bg-sand-accent" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-muted">Hydration</span>
                <span className="font-semibold text-heading">
                  {hydrationPct}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-sage-ink transition-all duration-300"
                  style={{ width: `${hydrationPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* GOOD FOOD, CHOSEN FOR YOU */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-2xl text-heading">
            Good food, chosen for you
          </h2>
          <Link
            to="/recommendations"
            className="text-xs font-semibold text-green hover:underline"
          >
            Explore all foods →
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {foods.slice(0, 3).map((food) => (
            <Link
              key={food.foodId}
              to="/recommendations"
              className="panel panel-interactive flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone="success">{food.category}</StatusBadge>
                  <span className="tabular-nums text-xs font-semibold text-sage-ink">
                    Score {food.score}
                  </span>
                </div>
                <h3 className="font-serif-display mt-3 text-lg text-heading">
                  {food.name}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted">
                  {food.reason}
                </p>
              </div>
              <p className="mt-3 text-[11px] font-medium text-muted">
                {food.calories} kcal · {food.proteinG}g protein · {food.fiberG}g fiber
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* A CLOSER LOOK */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-2xl text-heading">
          A closer look
        </h2>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="panel p-5 lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-serif-display text-lg text-heading">
                  Weight &amp; BMI Timeline
                </p>
                <p className="text-xs text-muted">
                  Recorded health check-ins over time
                </p>
              </div>
              <select
                value={range}
                onChange={(e) =>
                  setRange(e.target.value as '30d' | '90d' | 'all')
                }
                aria-label="Chart time range"
                className="rounded-lg border border-line bg-subtle px-2.5 py-1 text-xs font-medium text-heading"
              >
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="all">All time</option>
              </select>
            </div>
            {chartData.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e8df" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="weightKg"
                      name="Weight (kg)"
                      stroke="#355e45"
                      fill="#e9f0e5"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted">
                Log your height &amp; weight in Profile to plot trends.
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Link
              to="/reports"
              className="panel panel-interactive block p-5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-heading">
                  <FileText className="h-4 w-4 text-green" />
                  Recent lab insights
                </span>
                {latestReport ? (
                  <span className="rounded-full bg-sand-bg px-2.5 py-0.5 text-[11px] font-semibold text-sand-ink">
                    {outOfRangeCount} verify
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm font-medium text-heading">
                {latestReport
                  ? latestReport.fileName
                  : 'No lab reports uploaded yet'}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {latestReport
                  ? `${latestReport.markers.length} biomarkers · ${formatShortDate(latestReport.reportDate ?? latestReport.createdAt)}`
                  : 'Upload PDF or photo reports to track biomarkers'}
              </p>
            </Link>

            <div className="panel p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-heading">
                  <Activity className="h-4 w-4 text-green" />
                  Recently scanned
                </span>
                <Link
                  to="/history"
                  className="text-xs font-semibold text-green hover:underline"
                >
                  All history →
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {recentScans.length === 0 ? (
                  <p className="text-xs text-muted">No product scans yet.</p>
                ) : (
                  recentScans.map((scan) => {
                    const n = scan.confirmedNutrition ?? scan.extractedNutrition
                    const score = scan.scoreBreakdown?.score
                    return (
                      <Link
                        key={scan.id}
                        to="/nutriscan"
                        className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle px-3 py-2 transition-colors hover:bg-sage-bg/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-heading">
                            {n.productName ?? 'Scanned Food Label'}
                          </p>
                          <p className="truncate text-[11px] text-muted">
                            {n.brand ?? scan.source ?? 'OCR'} ·{' '}
                            {formatShortDate(scan.createdAt)}
                          </p>
                        </div>
                        {score !== undefined ? (
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              score >= 70
                                ? 'bg-sage-bg text-sage-ink'
                                : 'bg-clay-bg text-clay-ink'
                            }`}
                          >
                            {score}/100
                          </span>
                        ) : (
                          <StatusBadge tone="warning">Draft</StatusBadge>
                        )}
                      </Link>
                    )
                  })
                )}
              </div>
            </div>

            {feedbackSummary ? (
              <div className="panel flex items-center justify-between px-5 py-3.5 text-xs">
                <span className="inline-flex items-center gap-2 font-medium text-heading">
                  <BotMessageSquare className="h-4 w-4 text-green" />
                  Feedback &amp; Corrections
                </span>
                <span className="tabular-nums text-muted">
                  {feedbackSummary.counts.extractionCorrections} edits ·{' '}
                  {feedbackSummary.counts.scanFeedback +
                    feedbackSummary.counts.aiFeedback +
                    feedbackSummary.counts.recommendationFeedback}{' '}
                  ratings
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  )
}
