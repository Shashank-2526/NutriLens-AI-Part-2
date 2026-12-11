import {
  Download,
  ExternalLink,
  FileText,
  History,
  ScanLine,
  Search,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  deleteFoodLabelScan,
  deleteLabReport,
  fetchTrackingTrends,
} from '../services/nutriDataService'
import type { LabelScan, LabReport } from '../types/api'
import { formatShortDate, getScoreTone } from '../utils/healthCalculations'

type HistoryItem =
  | { kind: 'scan'; id: string; title: string; status: 'draft' | 'confirmed'; grade?: 'A' | 'B' | 'C' | 'D'; date: string; scan: LabelScan }
  | { kind: 'report'; id: string; title: string; status: 'draft' | 'confirmed'; date: string; report: LabReport }

const PAGE_SIZE = 6

export function HistoryPage() {
  const [scans, setScans] = useState<LabelScan[]>([])
  const [reports, setReports] = useState<LabReport[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'confirmed'>('all')
  const [gradeFilter, setGradeFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D'>('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const trends = await fetchTrackingTrends('all')
        if (!active) return
        setScans(trends.recentScans)
        setReports(trends.recentReports)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load history.')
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

  const items = useMemo<HistoryItem[]>(() => {
    const combined: HistoryItem[] = [
      ...scans.map((s) => ({
        kind: 'scan' as const,
        id: s.id,
        title:
          (s.confirmedNutrition ?? s.extractedNutrition).productName ??
          (s.barcode ? `Barcode ${s.barcode}` : 'Scanned Food Label'),
        status: s.status,
        grade: s.scoreBreakdown?.grade,
        date: s.createdAt,
        scan: s,
      })),
      ...reports.map((r) => ({
        kind: 'report' as const,
        id: r.id,
        title: r.fileName,
        status: r.status,
        date: r.reportDate ?? r.createdAt,
        report: r,
      })),
    ]
    combined.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    )
    return combined.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (gradeFilter !== 'all') {
        if (item.kind !== 'scan' || item.grade !== gradeFilter) return false
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matchTitle = item.title.toLowerCase().includes(q)
        const matchBarcode =
          item.kind === 'scan' && (item.scan.barcode ?? '').includes(q)
        if (!matchTitle && !matchBarcode) return false
      }
      return true
    })
  }, [scans, reports, search, statusFilter, gradeFilter])

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pagedItems = items.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  function handleDownload(item: HistoryItem) {
    const payload = item.kind === 'scan' ? item.scan : item.report
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${item.kind}_${item.title.replace(/[^a-z0-9._-]+/gi, '_')}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  async function handleDelete(item: HistoryItem) {
    setError(null)
    try {
      if (item.kind === 'scan') {
        await deleteFoodLabelScan(item.id)
        setScans((prev) => prev.filter((s) => s.id !== item.id))
      } else {
        await deleteLabReport(item.id)
        setReports((prev) => prev.filter((r) => r.id !== item.id))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.')
    }
  }

  if (loading) {
    return (
      <StatePanel
        variant="loading"
        title="Loading Scan & Report History"
        description="Fetching your saved food scans and laboratory reports."
      />
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Scan History & Report Management"
          subtitle="Search, filter, reopen, download, or delete your saved food scans and lab reports"
          action={<History className="h-4 w-4 text-brand-green-dark" />}
        />
        <CardBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search product, barcode, or report..."
                className="w-full rounded-xl border border-border bg-white py-2 pl-9 pr-3 text-xs focus:border-sky-accent focus:outline-none dark:bg-slate-900"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'draft' | 'confirmed')
                setPage(1)
              }}
              aria-label="Filter by status"
              className="rounded-xl border border-border bg-white px-3 py-2 text-xs text-navy-900 dark:bg-slate-900"
            >
              <option value="all">All Statuses</option>
              <option value="confirmed">Confirmed</option>
              <option value="draft">Draft</option>
            </select>
            <select
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value as 'all' | 'A' | 'B' | 'C' | 'D')
                setPage(1)
              }}
              aria-label="Filter by nutrition grade"
              className="rounded-xl border border-border bg-white px-3 py-2 text-xs text-navy-900 dark:bg-slate-900"
            >
              <option value="all">All Grades</option>
              <option value="A">Grade A</option>
              <option value="B">Grade B</option>
              <option value="C">Grade C</option>
              <option value="D">Grade D</option>
            </select>
          </div>

          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          ) : null}

          {pagedItems.length === 0 ? (
            <StatePanel
              variant="empty"
              title="No matching history items"
              description="Try clearing filters or scan a food label / upload a lab report."
            />
          ) : (
            <ul className="divide-y divide-border">
              {pagedItems.map((item) => (
                <li
                  key={`${item.kind}-${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-navy-900">
                      {item.kind === 'scan' ? (
                        <ScanLine className="h-4 w-4 text-brand-green-dark" />
                      ) : (
                        <FileText className="h-4 w-4 text-sky-accent" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-navy-900">
                        {item.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {item.kind === 'scan' ? 'Food Scan' : 'Lab Report'} ·{' '}
                        {formatShortDate(item.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.kind === 'scan' && item.grade ? (
                      <StatusBadge tone={getScoreTone(item.grade)}>
                        Grade {item.grade}
                      </StatusBadge>
                    ) : null}
                    <StatusBadge
                      tone={item.status === 'confirmed' ? 'success' : 'warning'}
                    >
                      {item.status}
                    </StatusBadge>
                    <Link
                      to={item.kind === 'scan' ? '/nutriscan' : '/reports'}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-surface"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-surface"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
              <span className="text-ink-muted">
                Page {currentPage} of {totalPages} ({items.length} items)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-border px-3 py-1 font-medium text-navy-900 disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-border px-3 py-1 font-medium text-navy-900 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </div>
  )
}
