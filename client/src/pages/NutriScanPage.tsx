import {
  AlertCircle,
  Barcode,
  Camera,
  CheckCircle2,
  GitCompare,
  Loader2,
  ScanLine,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import {
  useEffect,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react'
import { BarcodeScannerModal } from '../components/nutriscan/BarcodeScannerModal'
import { OllamaScanVoicePanel } from '../components/nutriscan/OllamaScanVoicePanel'
import { CameraCaptureModal } from '../components/ui/CameraCaptureModal'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatePanel } from '../components/ui/StatePanel'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  compareScannedProducts,
  confirmFoodLabelScan,
  listScans,
  lookupBarcodeScan,
  replaceFoodLabelScanImage,
  submitScanFeedback,
  uploadMultiFoodLabelScans,
} from '../services/nutriDataService'
import type {
  LabelScan,
  MicronutrientFields,
  NutritionFields,
  ProductComparisonResult,
} from '../types/api'
import { formatShortDate, getScoreTone } from '../utils/healthCalculations'

const EMPTY_MICRONUTRIENTS: MicronutrientFields = {
  vitaminA_ug: null,
  vitaminC_mg: null,
  vitaminD_ug: null,
  calcium_mg: null,
  iron_mg: null,
  potassium_mg: null,
}

const MICRONUTRIENT_FIELD_LABELS: Array<{
  key: keyof MicronutrientFields
  label: string
  unit: string
}> = [
  { key: 'vitaminA_ug', label: 'Vitamin A', unit: 'µg' },
  { key: 'vitaminC_mg', label: 'Vitamin C', unit: 'mg' },
  { key: 'vitaminD_ug', label: 'Vitamin D', unit: 'µg' },
  { key: 'calcium_mg', label: 'Calcium', unit: 'mg' },
  { key: 'iron_mg', label: 'Iron', unit: 'mg' },
  { key: 'potassium_mg', label: 'Potassium', unit: 'mg' },
]

const NUMERIC_FIELD_LABELS: Array<{
  key: keyof Omit<NutritionFields, 'brand' | 'productName' | 'servingSize'>
  label: string
  unit: string
}> = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbohydratesG', label: 'Carbohydrates', unit: 'g' },
  { key: 'dietaryFiberG', label: 'Dietary Fiber', unit: 'g' },
  { key: 'totalFatG', label: 'Total Fat', unit: 'g' },
  { key: 'saturatedFatG', label: 'Saturated Fat', unit: 'g' },
  { key: 'transFatG', label: 'Trans Fat', unit: 'g' },
  { key: 'totalSugarG', label: 'Total Sugar', unit: 'g' },
  { key: 'addedSugarG', label: 'Added Sugar', unit: 'g' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
]

export function NutriScanPage() {
  const [scans, setScans] = useState<LabelScan[]>([])
  const [activeScan, setActiveScan] = useState<LabelScan | null>(null)
  const [editableFields, setEditableFields] = useState<NutritionFields | null>(
    null,
  )
  const [editableMicronutrients, setEditableMicronutrients] =
    useState<MicronutrientFields>({ ...EMPTY_MICRONUTRIENTS })
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([])
  const [comparison, setComparison] = useState<ProductComparisonResult | null>(
    null,
  )

  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [lookingUpBarcode, setLookingUpBarcode] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [labelCameraOpen, setLabelCameraOpen] = useState(false)
  const [queuedImages, setQueuedImages] = useState<
    Array<{ file: File; previewUrl: string }>
  >([])
  const [isDragging, setIsDragging] = useState(false)
  const [barcodeInput, setBarcodeInput] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [replacingImage, setReplacingImage] = useState(false)
  const [unreadableFields, setUnreadableFields] = useState<string[]>([])
  const [scanFeedbackSent, setScanFeedbackSent] = useState<
    Record<string, boolean>
  >({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const data = await listScans()
        if (!active) return
        setScans(data)
        if (data.length > 0) {
          setActiveScan(data[0])
          setEditableFields(
            data[0].confirmedNutrition ?? data[0].extractedNutrition,
          )
          setEditableMicronutrients({
            ...EMPTY_MICRONUTRIENTS,
            ...(data[0].micronutrients ?? {}),
          })
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load scans.',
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

  function enqueueFoodLabelFiles(files: File[]) {
    setError(null)
    const valid: Array<{ file: File; previewUrl: string }> = []
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError('Only JPG, JPEG, PNG, and WebP images are supported.')
        continue
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} exceeds the 5 MB limit.`)
        continue
      }
      valid.push({ file, previewUrl: URL.createObjectURL(file) })
    }
    if (valid.length === 0) return
    setQueuedImages((prev) => {
      const combined = [...prev, ...valid]
      if (combined.length > 5) {
        setError('Up to 5 images can be attached per product.')
        for (const item of combined.slice(5)) {
          URL.revokeObjectURL(item.previewUrl)
        }
        return combined.slice(0, 5)
      }
      return combined
    })
  }

  function removeQueuedImage(index: number) {
    setQueuedImages((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((_, idx) => idx !== index)
    })
  }

  async function processQueuedImages() {
    if (queuedImages.length === 0) return
    setError(null)
    setUploading(true)
    try {
      const scan = await uploadMultiFoodLabelScans(
        queuedImages.map((item) => item.file),
      )
      setScans((prev) => [scan, ...prev])
      setActiveScan(scan)
      setEditableFields({ ...scan.extractedNutrition })
      setEditableMicronutrients({
        ...EMPTY_MICRONUTRIENTS,
        ...(scan.micronutrients ?? {}),
      })
      for (const item of queuedImages) {
        URL.revokeObjectURL(item.previewUrl)
      }
      setQueuedImages([])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to extract food label.',
      )
    } finally {
      setUploading(false)
    }
  }

  function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length === 0) return
    enqueueFoodLabelFiles(files)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length > 0) {
      enqueueFoodLabelFiles(files)
    }
  }

  async function runBarcodeLookup(code: string) {
    const clean = code.trim()
    if (!/^\d{8,14}$/.test(clean)) {
      setError('Enter a valid 8 to 14 digit product barcode (EAN/UPC).')
      return
    }
    setError(null)
    setLookingUpBarcode(true)
    try {
      const scan = await lookupBarcodeScan(clean)
      setScans((prev) => [scan, ...prev])
      setActiveScan(scan)
      setEditableFields({ ...scan.extractedNutrition })
      setEditableMicronutrients({
        ...EMPTY_MICRONUTRIENTS,
        ...(scan.micronutrients ?? {}),
      })
      setBarcodeInput(clean)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Barcode lookup failed. Try uploading a label photo instead.',
      )
    } finally {
      setLookingUpBarcode(false)
    }
  }

  function handleBarcodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void runBarcodeLookup(barcodeInput)
  }

  function updateNumericField(
    key: keyof Omit<NutritionFields, 'brand' | 'productName' | 'servingSize'>,
    raw: string,
  ) {
    if (!editableFields) return
    if (raw.trim() === '') {
      setEditableFields({ ...editableFields, [key]: null })
      return
    }
    const parsed = Number(raw)
    if (!Number.isNaN(parsed) && parsed >= 0) {
      setEditableFields({ ...editableFields, [key]: parsed })
    }
  }

  function updateMicronutrientField(
    key: keyof MicronutrientFields,
    raw: string,
  ) {
    if (raw.trim() === '') {
      setEditableMicronutrients((prev) => ({ ...prev, [key]: null }))
      return
    }
    const parsed = Number(raw)
    if (!Number.isNaN(parsed) && parsed >= 0) {
      setEditableMicronutrients((prev) => ({ ...prev, [key]: parsed }))
    }
  }

  function toggleUnreadableField(
    key: keyof Omit<NutritionFields, 'brand' | 'productName' | 'servingSize'>,
  ) {
    setUnreadableFields((prev) => {
      const exists = prev.includes(key)
      const next = exists ? prev.filter((item) => item !== key) : [...prev, key]
      if (!exists && editableFields) {
        setEditableFields({ ...editableFields, [key]: null })
      }
      return next
    })
  }

  async function handleReplaceImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !activeScan) return
    setError(null)
    setReplacingImage(true)
    try {
      const updated = await replaceFoodLabelScanImage(activeScan.id, file)
      setActiveScan(updated)
      setEditableFields({ ...updated.extractedNutrition })
      setUnreadableFields(updated.unreadableFields ?? [])
      setScans((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to replace scan image.',
      )
    } finally {
      setReplacingImage(false)
    }
  }

  async function handleConfirmScan() {
    if (!activeScan || !editableFields) return
    setConfirming(true)
    setError(null)
    try {
      const updated = await confirmFoodLabelScan(
        activeScan.id,
        editableFields,
        editableMicronutrients,
        unreadableFields,
      )
      setActiveScan(updated)
      setEditableFields(updated.confirmedNutrition ?? updated.extractedNutrition)
      setUnreadableFields(updated.unreadableFields ?? [])
      setEditableMicronutrients({
        ...EMPTY_MICRONUTRIENTS,
        ...(updated.micronutrients ?? {}),
      })
      setScans((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not confirm nutrition scan.',
      )
    } finally {
      setConfirming(false)
    }
  }

  function toggleCompareId(id: string) {
    setSelectedCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  async function handleCompare() {
    if (selectedCompareIds.length < 2) {
      setError('Select at least 2 confirmed products to compare.')
      return
    }
    setError(null)
    try {
      const result = await compareScannedProducts(selectedCompareIds)
      setComparison(result)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to compare products.',
      )
    }
  }

  if (loading) {
    return (
      <StatePanel
        variant="loading"
        title="Loading NutriScan AI"
        description="Fetching your scanned packaged food labels and scores."
      />
    )
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl bg-hero-green p-6 text-white shadow-md sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase">
          LABEL INTELLIGENCE
        </span>
        <h1 className="font-serif-display mt-2 text-3xl sm:text-4xl">
          Every label tells a story.
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-white/85 sm:text-sm">
          Attach up to 5 photos for pre-OCR quality checks, scan product
          barcodes, verify extracted nutrition facts, and inspect your
          NutriLens TrustScore.
        </p>
      </section>

      {scannerOpen ? (
        <BarcodeScannerModal
          onDetected={(code) => {
            setScannerOpen(false)
            void runBarcodeLookup(code)
          }}
          onClose={() => setScannerOpen(false)}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Scan Product Barcode (India & Global)"
            subtitle="Look up packaged foods via Open Food Facts & barcode-list.com (EAN-13 / UPC)"
            action={
              <Barcode className="h-4 w-4 text-brand-green-dark" />
            }
          />
          <CardBody className="space-y-4">
            <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="e.g. 8901058851571 or 3017620422003"
                className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm focus:border-sky-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookingUpBarcode}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163a5c] disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                {lookingUpBarcode ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span>Lookup</span>
              </button>
            </form>

            <button
              type="button"
              disabled={lookingUpBarcode}
              onClick={() => setScannerOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-brand-green-soft px-4 py-2.5 text-sm font-medium text-brand-green-dark transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            >
              <Camera className="h-4 w-4" />
              <span>Scan Barcode with Camera or Image</span>
            </button>

            <p className="text-[11px] text-ink-muted">
              Powered by Open Food Facts (ODbL) with barcode-list.com fallback.
              If nutrition facts are missing, enter them below or scan the label
              photo.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Upload Packaged Food Label (Multi-Image OCR)"
            subtitle="Attach up to 5 photos (front, nutrition table, ingredients) via drag-and-drop, file picker, or camera (JPG/PNG/WebP, max 5 MB)."
          />
          <CardBody className="space-y-4">
            {uploading ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-green/50 bg-surface px-6 py-8 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
                <p className="mt-2 text-sm font-medium text-navy-900">
                  Validating image quality &amp; running OCR...
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Checking blur, resolution, lighting, glare, and extracting nutrition facts
                </p>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`space-y-3 rounded-2xl border-2 border-dashed p-3 transition-colors ${
                  isDragging
                    ? 'border-brand-green bg-brand-green-soft/30'
                    : 'border-border bg-surface/60'
                }`}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setLabelCameraOpen(true)}
                    disabled={queuedImages.length >= 5}
                    className="btn-glossy flex cursor-pointer flex-col items-center justify-center rounded-xl border border-border bg-surface px-4 py-5 text-center transition-colors hover:border-brand-green hover:bg-brand-green-soft/30 disabled:opacity-50"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-green-soft text-brand-green-dark dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Camera className="h-5 w-5" />
                    </span>
                    <p className="mt-2 text-sm font-semibold text-navy-900">
                      Open Camera
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Add live photo ({queuedImages.length}/5)
                    </p>
                  </button>

                  <label className="btn-glossy flex cursor-pointer flex-col items-center justify-center rounded-xl border border-border bg-surface px-4 py-5 text-center transition-colors hover:border-sky-accent hover:bg-sky-soft/40">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-soft text-sky-accent dark:bg-sky-500/15 dark:text-sky-300">
                      <Upload className="h-5 w-5" />
                    </span>
                    <p className="mt-2 text-sm font-semibold text-navy-900">
                      Drop or Select Images
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Up to 5 JPG, PNG, WebP files
                    </p>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileSelect}
                      disabled={uploading || queuedImages.length >= 5}
                      className="sr-only"
                    />
                  </label>
                </div>

                {queuedImages.length > 0 ? (
                  <div className="space-y-3 border-t border-border pt-3">
                    <div className="flex flex-wrap gap-2.5">
                      {queuedImages.map((item, idx) => (
                        <div
                          key={`${item.file.name}-${idx}`}
                          className="relative h-16 w-16 overflow-hidden rounded-xl border border-border bg-white"
                        >
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => removeQueuedImage(idx)}
                            aria-label={`Remove ${item.file.name}`}
                            className="absolute right-0.5 top-0.5 rounded-full bg-navy-900/80 p-0.5 text-white hover:bg-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => void processQueuedImages()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#163a5c] dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      <ScanLine className="h-4 w-4" />
                      <span>
                        Extract &amp; Check Quality ({queuedImages.length}{' '}
                        {queuedImages.length === 1 ? 'image' : 'images'})
                      </span>
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {activeScan && editableFields ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader
              title="Verify Extracted Nutrition Values"
              subtitle={`Scan date: ${formatShortDate(activeScan.createdAt)} · Leave blank if unavailable (stored as null)`}
              action={
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-slate-100">
                    {replacingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>Replace Image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleReplaceImage(e)}
                      disabled={replacingImage}
                      className="sr-only"
                    />
                  </label>
                  <StatusBadge
                    tone={
                      activeScan.status === 'confirmed' ? 'success' : 'warning'
                    }
                  >
                    {activeScan.status === 'confirmed'
                      ? 'Confirmed'
                      : 'Draft Review'}
                  </StatusBadge>
                </div>
              }
            />
            <CardBody className="space-y-4">
              {activeScan.warnings.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                  {activeScan.warnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                </div>
              ) : null}

              {activeScan.imageQuality &&
              activeScan.imageQuality.some((iq) => !iq.isAcceptable) &&
              (activeScan.confidence ?? 0) === 0 ? (
                <div className="space-y-2 rounded-xl border border-border bg-surface/70 p-3 text-xs">
                  <p className="font-semibold text-navy-900">
                    Pre-OCR Image Quality Checks
                  </p>
                  {activeScan.imageQuality.map((iq, idx) => (
                    <div
                      key={`${iq.filename}-${idx}`}
                      className="flex flex-col gap-1 rounded-lg border border-border bg-white/80 p-2 dark:bg-slate-900/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-navy-900">
                          {iq.filename} ({iq.width}×{iq.height}px)
                        </span>
                        <StatusBadge
                          tone={iq.isAcceptable ? 'success' : 'warning'}
                        >
                          {iq.isAcceptable
                            ? 'Quality OK'
                            : iq.issues.join(', ')}
                        </StatusBadge>
                      </div>
                      {iq.suggestions.length > 0 ? (
                        <ul className="list-disc pl-4 text-amber-700 dark:text-amber-300">
                          {iq.suggestions.map((s) => (
                            <li key={s}>{s}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-navy-900">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={editableFields.brand ?? ''}
                    onChange={(e) =>
                      setEditableFields({
                        ...editableFields,
                        brand: e.target.value || null,
                      })
                    }
                    placeholder="e.g. Britannia"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm focus:border-sky-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-900">
                    Product Name
                  </label>
                  <input
                    type="text"
                    value={editableFields.productName ?? ''}
                    onChange={(e) =>
                      setEditableFields({
                        ...editableFields,
                        productName: e.target.value || null,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm focus:border-sky-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-900">
                    Serving Size
                  </label>
                  <input
                    type="text"
                    value={editableFields.servingSize ?? ''}
                    onChange={(e) =>
                      setEditableFields({
                        ...editableFields,
                        servingSize: e.target.value || null,
                      })
                    }
                    placeholder="e.g. 30 g"
                    className="mt-1 w-full rounded-xl border border-border px-3 py-2 text-sm focus:border-sky-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {NUMERIC_FIELD_LABELS.map((field) => {
                  const isUnreadable = unreadableFields.includes(field.key)
                  const rawVal = editableFields[field.key]
                  const origVal = activeScan.extractedNutrition[field.key]
                  const isCorrected = !isUnreadable && rawVal !== origVal
                  const baseStatus = activeScan.fieldStatus?.[field.key]
                  const statusLabel = isUnreadable
                    ? 'Unreadable'
                    : isCorrected
                      ? 'Corrected'
                      : rawVal === null || rawVal === undefined
                        ? 'Missing'
                        : baseStatus === 'low'
                          ? 'Low Conf.'
                          : 'High'
                  const statusTone = isUnreadable
                    ? 'danger'
                    : isCorrected
                      ? 'info'
                      : rawVal === null || rawVal === undefined
                        ? 'neutral'
                        : baseStatus === 'low'
                          ? 'warning'
                          : 'success'
                  return (
                    <div
                      key={field.key}
                      className={`rounded-xl border p-2.5 ${
                        isUnreadable
                          ? 'border-rose-200 bg-rose-50/40 dark:border-rose-500/30 dark:bg-rose-500/10'
                          : isCorrected
                            ? 'border-blue-200 bg-sky-soft/30 dark:border-sky-500/30'
                            : 'border-border'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <label className="block text-xs font-medium text-navy-900">
                          {field.label} ({field.unit})
                        </label>
                        <StatusBadge tone={statusTone} className="text-[10px]">
                          {statusLabel}
                        </StatusBadge>
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        disabled={isUnreadable}
                        placeholder={
                          isUnreadable ? 'Marked unreadable' : 'Not on label (null)'
                        }
                        value={editableFields[field.key] ?? ''}
                        onChange={(e) =>
                          updateNumericField(field.key, e.target.value)
                        }
                        className="mt-1.5 w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm focus:border-sky-accent focus:outline-none disabled:opacity-60 dark:bg-slate-900/40"
                      />
                      <button
                        type="button"
                        onClick={() => toggleUnreadableField(field.key)}
                        className="mt-1 text-[11px] font-medium text-ink-muted hover:text-rose-600"
                      >
                        {isUnreadable ? 'Undo unreadable' : 'Mark unreadable'}
                      </button>
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-border pt-3">
                <p className="mb-2 text-xs font-semibold text-navy-900">
                  Vitamins &amp; Minerals (optional)
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {MICRONUTRIENT_FIELD_LABELS.map((field) => (
                    <div key={field.key}>
                      <label className="block text-xs font-medium text-ink-muted">
                        {field.label} ({field.unit})
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        placeholder="Not listed"
                        value={editableMicronutrients[field.key] ?? ''}
                        onChange={(e) =>
                          updateMicronutrientField(field.key, e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-border px-3 py-1.5 text-xs focus:border-sky-accent focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={confirming}
                onClick={() => void handleConfirmScan()}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-green-dark disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {confirming
                    ? 'Calculating Score...'
                    : 'Confirm Values & Calculate Score'}
                </span>
              </button>
            </CardBody>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader
              title="Nutrition Score Breakdown"
              subtitle="Deterministic transparency"
              action={
                <ScanLine className="h-4 w-4 text-brand-green-dark" />
              }
            />
            <CardBody className="space-y-4">
              {activeScan.scoreBreakdown ? (
                <>
                  <div className="flex items-center justify-between rounded-2xl bg-surface p-4">
                    <div>
                      <p className="text-xs text-ink-muted">Overall Score</p>
                      <p className="text-3xl font-bold text-navy-900">
                        {activeScan.scoreBreakdown.score}
                        <span className="text-sm font-normal text-ink-muted">
                          /100
                        </span>
                      </p>
                    </div>
                    <StatusBadge
                      tone={getScoreTone(activeScan.scoreBreakdown.grade)}
                    >
                      Grade {activeScan.scoreBreakdown.grade}
                    </StatusBadge>
                  </div>

                  {activeScan.scoreBreakdown.baseScore !== undefined ? (
                    <div className="rounded-xl border border-border bg-surface/60 p-3 text-xs">
                      <div className="flex items-center justify-between text-ink-muted">
                        <span>
                          Base Score:{' '}
                          <strong className="text-navy-900">
                            {activeScan.scoreBreakdown.baseScore}
                          </strong>
                        </span>
                        <span>
                          Basis:{' '}
                          <strong className="text-navy-900">
                            {activeScan.scoreBreakdown.servingBasis ?? 'Per serving'}
                          </strong>
                        </span>
                      </div>
                      {activeScan.scoreBreakdown.adjustments &&
                      activeScan.scoreBreakdown.adjustments.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {activeScan.scoreBreakdown.adjustments.map((adj) => (
                            <span
                              key={`${adj.nutrient}-${adj.reason}`}
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                adj.delta >= 0
                                  ? 'border-emerald-200 bg-brand-green-soft text-brand-green-dark'
                                  : 'border-rose-200 bg-rose-50 text-rose-700'
                              }`}
                            >
                              {adj.delta >= 0 ? `+${adj.delta}` : adj.delta}{' '}
                              {adj.nutrient}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {activeScan.ingredientIntelligence ? (
                    <div className="space-y-2 rounded-xl border border-border bg-surface/60 p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-navy-900">
                          Ingredient &amp; Personal Suitability
                        </span>
                        <StatusBadge
                          tone={
                            activeScan.ingredientIntelligence.personalSuitability ===
                            'Suitable'
                              ? 'success'
                              : activeScan.ingredientIntelligence
                                    .personalSuitability === 'Caution'
                                ? 'warning'
                                : 'danger'
                          }
                        >
                          {activeScan.ingredientIntelligence.personalSuitability}
                        </StatusBadge>
                      </div>
                      {activeScan.ingredientIntelligence.allergenWarnings.length >
                      0 ? (
                        <div className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
                          <p className="font-semibold">Allergen Warning</p>
                          {activeScan.ingredientIntelligence.allergenWarnings.map(
                            (w) => (
                              <p key={w}>{w}</p>
                            ),
                          )}
                        </div>
                      ) : null}
                      {activeScan.ingredientIntelligence.dietaryConflicts.length >
                      0 ? (
                        <div className="text-amber-700 dark:text-amber-300">
                          {activeScan.ingredientIntelligence.dietaryConflicts.map(
                            (c) => (
                              <p key={c}>• {c}</p>
                            ),
                          )}
                        </div>
                      ) : null}
                      {activeScan.ingredientIntelligence.attentionIngredients
                        .length > 0 ? (
                        <div>
                          <p className="font-medium text-navy-900">
                            Attention Ingredients:
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {activeScan.ingredientIntelligence.attentionIngredients.map(
                              (item) => (
                                <StatusBadge key={item.ingredient} tone="warning">
                                  {item.ingredient}: {item.reason}
                                </StatusBadge>
                              ),
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {activeScan.scoreBreakdown.positives.length > 0 ? (
                    <div>
                      <p className="text-xs font-semibold text-brand-green-dark dark:text-emerald-300">
                        Positive Highlights
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-ink">
                        {activeScan.scoreBreakdown.positives.map((p) => (
                          <li key={p}>+ {p}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {activeScan.scoreBreakdown.concerns.length > 0 ? (
                    <div>
                      <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        Nutritional Concerns
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-ink">
                        {activeScan.scoreBreakdown.concerns.map((c) => (
                          <li key={c}>- {c}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {activeScan.scoreBreakdown.missingFields.length > 0 ? (
                    <p className="text-xs text-ink-muted">
                      Missing fields (not scored as zero):{' '}
                      {activeScan.scoreBreakdown.missingFields.join(', ')}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                    <span className="text-ink-muted">
                      Was this scan extraction &amp; score accurate?
                    </span>
                    {scanFeedbackSent[activeScan.id] !== undefined ? (
                      <StatusBadge tone="success">Feedback saved</StatusBadge>
                    ) : (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void submitScanFeedback(activeScan.id, true)
                            setScanFeedbackSent((prev) => ({
                              ...prev,
                              [activeScan.id]: true,
                            }))
                          }}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-brand-green-soft"
                        >
                          Accurate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void submitScanFeedback(activeScan.id, false)
                            setScanFeedbackSent((prev) => ({
                              ...prev,
                              [activeScan.id]: false,
                            }))
                          }}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-rose-50"
                        >
                          Needs work
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink-muted">
                  Review and confirm the extracted fields on the left to compute
                  the transparent nutrition score.
                </p>
              )}

              {activeScan.trustScore ? (
                <div className="rounded-xl border border-border bg-surface/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-navy-900">
                      <ShieldCheck className="h-4 w-4 text-brand-green-dark" />
                      NutriLens TrustScore
                    </span>
                    <StatusBadge
                      tone={
                        activeScan.trustScore.level === 'High'
                          ? 'success'
                          : activeScan.trustScore.level === 'Moderate'
                            ? 'warning'
                            : 'danger'
                      }
                    >
                      {activeScan.trustScore.score}/100 · {activeScan.trustScore.level}
                    </StatusBadge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-ink-muted sm:grid-cols-3">
                    <div>
                      OCR Conf.:{' '}
                      <strong className="text-navy-900">
                        {activeScan.trustScore.ocrConfidencePct}%
                      </strong>
                    </div>
                    <div>
                      Extracted:{' '}
                      <strong className="text-navy-900">
                        {activeScan.trustScore.extractedCount}/
                        {activeScan.trustScore.totalCoreFields}
                      </strong>
                    </div>
                    <div>
                      Status:{' '}
                      <strong className="capitalize text-navy-900">
                        {activeScan.trustScore.verificationStatus}
                      </strong>
                    </div>
                    <div>
                      Missing:{' '}
                      <strong className="text-navy-900">
                        {activeScan.trustScore.missingFields.length}
                      </strong>
                    </div>
                    <div>
                      Uncertain:{' '}
                      <strong className="text-navy-900">
                        {activeScan.trustScore.uncertainFields.length}
                      </strong>
                    </div>
                    <div>
                      Corrected:{' '}
                      <strong className="text-navy-900">
                        {activeScan.trustScore.userCorrectedFields.length}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold text-navy-900">
                  Vitamins &amp; Minerals
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  {MICRONUTRIENT_FIELD_LABELS.map(({ key, label, unit }) => {
                    const val =
                      activeScan.micronutrients?.[key] ??
                      editableMicronutrients[key] ??
                      null
                    const isPresent = typeof val === 'number' && val > 0
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5"
                      >
                        <span className="text-ink-muted">{label}</span>
                        <span className="flex items-center gap-1.5">
                          <span
                            className={
                              isPresent
                                ? 'rounded-full bg-brand-green-soft px-2 py-0.5 text-[10px] font-semibold text-brand-green-dark dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-medium text-ink-muted dark:bg-slate-700/60 dark:text-slate-300'
                            }
                          >
                            {isPresent ? 'Present' : 'Absent'}
                          </span>
                          {isPresent ? (
                            <span className="font-medium text-navy-900">
                              {val} {unit}
                            </span>
                          ) : null}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {activeScan.source === 'barcode' ? (
                <p className="border-t border-border pt-3 text-[11px] text-ink-muted">
                  Barcode {activeScan.barcode} · Data sourced from Open Food
                  Facts (ODbL).
                </p>
              ) : null}
            </CardBody>
          </Card>
        </div>
      ) : null}

      {activeScan ? <OllamaScanVoicePanel scan={activeScan} /> : null}

      <Card>
        <CardHeader
          title="Saved Scans & Product Comparison"
          subtitle="Select 2 or more confirmed scans to compare side by side"
          action={
            <button
              type="button"
              onClick={() => void handleCompare()}
              disabled={selectedCompareIds.length < 2}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2942] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#163a5c] disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compare Selected ({selectedCompareIds.length})</span>
            </button>
          }
        />
        <CardBody className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {scans.map((scan) => {
              const name =
                scan.confirmedNutrition?.productName ??
                scan.extractedNutrition.productName ??
                'Unnamed Product'
              const isSelected = selectedCompareIds.includes(scan.id)
              return (
                <div
                  key={scan.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5"
                >
                  <label className="flex min-w-0 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={scan.status !== 'confirmed'}
                      onChange={() => toggleCompareId(scan.id)}
                      className="h-4 w-4 rounded border-border"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy-900">
                        {name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {formatShortDate(scan.createdAt)}
                      </p>
                    </div>
                  </label>
                  <div className="flex items-center gap-2">
                    {scan.scoreBreakdown ? (
                      <StatusBadge
                        tone={getScoreTone(scan.scoreBreakdown.grade)}
                      >
                        {scan.scoreBreakdown.score}/100
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="warning">Draft</StatusBadge>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveScan(scan)
                        setEditableFields(
                          scan.confirmedNutrition ?? scan.extractedNutrition,
                        )
                        setEditableMicronutrients({
                          ...EMPTY_MICRONUTRIENTS,
                          ...(scan.micronutrients ?? {}),
                        })
                      }}
                      className="text-xs font-medium text-sky-accent hover:underline"
                    >
                      Open
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {comparison ? (
            <div className="rounded-2xl border border-blue-200 bg-sky-soft/60 p-4 dark:border-sky-500/30 dark:bg-sky-500/10">
              <p className="text-sm font-semibold text-navy-900">
                Comparison Result
              </p>
              <p className="mt-1 text-xs text-navy-800 dark:text-slate-200">
                {comparison.summary}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-blue-200 text-navy-900 dark:border-sky-500/30">
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 pr-3">Score</th>
                      <th className="py-2 pr-3">Calories</th>
                      <th className="py-2 pr-3">Protein</th>
                      <th className="py-2 pr-3">Sugar</th>
                      <th className="py-2">Sodium</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.scans.map((s) => {
                      const n = s.confirmedNutrition ?? s.extractedNutrition
                      return (
                        <tr key={s.id} className="border-b border-blue-100">
                          <td className="py-2 pr-3 font-medium text-navy-900">
                            {n.productName ?? 'Unnamed'}
                            {comparison.winnerScanId === s.id
                              ? ' (Top Choice)'
                              : ''}
                          </td>
                          <td className="py-2 pr-3">
                            {s.scoreBreakdown?.score ?? '—'}
                          </td>
                          <td className="py-2 pr-3">
                            {n.calories ?? 'null'} kcal
                          </td>
                          <td className="py-2 pr-3">
                            {n.proteinG ?? 'null'} g
                          </td>
                          <td className="py-2 pr-3">
                            {n.totalSugarG ?? 'null'} g
                          </td>
                          <td className="py-2">{n.sodiumMg ?? 'null'} mg</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </CardBody>
      </Card>

      {labelCameraOpen ? (
        <CameraCaptureModal
          title="Capture Food Label"
          subtitle="Align the nutrition facts panel clearly and take a photo"
          fileNamePrefix="food-label"
          onCapture={(file) => {
            setLabelCameraOpen(false)
            enqueueFoodLabelFiles([file])
          }}
          onClose={() => setLabelCameraOpen(false)}
        />
      ) : null}
    </div>
  )
}
