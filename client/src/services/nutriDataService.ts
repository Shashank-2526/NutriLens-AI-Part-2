import type {
  BmiResult,
  ChatResponse,
  CuisineRegion,
  HealthProfile,
  LabelScan,
  LabMarker,
  LabReport,
  MealPlan,
  MealSlotKey,
  MicronutrientFields,
  NutritionFields,
  OllamaAgentResponse,
  OllamaAgentStatus,
  OllamaLanguage,
  ProductComparisonResult,
  RecommendationResponse,
  TrackingTrends,
} from '../types/api'
import {
  calculateBmiValue,
  computeLocalPreviewScore,
} from '../utils/healthCalculations'
import { apiClient, getApiErrorMessage } from './apiClient'
import { IS_MOCK_API } from './authService'

const MOCK_STATE_KEY = 'nutrilens_mock_workspace_v1'

interface MockWorkspaceState {
  profile: HealthProfile
  scans: LabelScan[]
  reports: LabReport[]
  recommendations: RecommendationResponse | null
  trends: TrackingTrends['bmiHistory']
}

const INITIAL_MOCK_STATE: MockWorkspaceState = {
  profile: {
    age: 21,
    heightCm: 172,
    weightKg: 67.5,
    activityLevel: 'moderate',
    dietaryPreferences: ['vegetarian', 'high-protein'],
    allergies: ['peanuts'],
    healthGoals: ['balanced-nutrition', 'lean-muscle'],
    updatedAt: '2026-11-20T09:00:00.000Z',
  },
  scans: [
    {
      id: 'scan-oats-1',
      status: 'confirmed',
      extractedNutrition: {
        productName: 'Rolled Oats & Chia Blend',
        servingSize: '40 g',
        calories: 152,
        proteinG: 5.8,
        carbohydratesG: 25.4,
        totalFatG: 3.1,
        saturatedFatG: 0.5,
        transFatG: 0,
        totalSugarG: 1.2,
        addedSugarG: 0,
        sodiumMg: 12,
      },
      confirmedNutrition: {
        productName: 'Rolled Oats & Chia Blend',
        servingSize: '40 g',
        calories: 152,
        proteinG: 5.8,
        carbohydratesG: 25.4,
        totalFatG: 3.1,
        saturatedFatG: 0.5,
        transFatG: 0,
        totalSugarG: 1.2,
        addedSugarG: 0,
        sodiumMg: 12,
      },
      ingredients: ['Whole grain rolled oats', 'Chia seeds'],
      allergens: ['gluten'],
      scoreBreakdown: {
        score: 95,
        grade: 'A',
        positives: [
          'Moderate protein (5.8 g)',
          'Low sugar (1.2 g)',
          'Low sodium (12 mg)',
        ],
        concerns: [],
        missingFields: [],
      },
      confidence: 0.94,
      warnings: [],
      createdAt: '2026-11-22T10:15:00.000Z',
    },
    {
      id: 'scan-bar-2',
      status: 'confirmed',
      extractedNutrition: {
        productName: 'Crunchy Choco Granola Bar',
        servingSize: '35 g',
        calories: 178,
        proteinG: 3.2,
        carbohydratesG: 24.0,
        totalFatG: 7.4,
        saturatedFatG: 3.9,
        transFatG: null,
        totalSugarG: 11.5,
        addedSugarG: 9.0,
        sodiumMg: 115,
      },
      confirmedNutrition: {
        productName: 'Crunchy Choco Granola Bar',
        servingSize: '35 g',
        calories: 178,
        proteinG: 3.2,
        carbohydratesG: 24.0,
        totalFatG: 7.4,
        saturatedFatG: 3.9,
        transFatG: null,
        totalSugarG: 11.5,
        addedSugarG: 9.0,
        sodiumMg: 115,
      },
      ingredients: ['Oats', 'Sugar', 'Cocoa solids', 'Palm oil'],
      allergens: ['milk', 'soy'],
      scoreBreakdown: {
        score: 69,
        grade: 'B',
        positives: ['Low sodium (115 mg)'],
        concerns: [],
        missingFields: ['Trans Fat'],
      },
      confidence: 0.87,
      warnings: ['Trans fat value was not visible on label and kept as null.'],
      createdAt: '2026-11-24T14:30:00.000Z',
    },
  ],
  reports: [
    {
      id: 'report-cbc-1',
      fileName: 'Routine_Metabolic_Panel_Nov2026.pdf',
      reportDate: '2026-11-15',
      status: 'confirmed',
      extractionMethod: 'pymupdf',
      markers: [
        {
          id: 'm-1',
          markerName: 'Hemoglobin',
          value: '14.2',
          unit: 'g/dL',
          referenceRange: '13.0 - 17.0',
          uncertain: false,
          confirmed: true,
        },
        {
          id: 'm-2',
          markerName: 'Fasting Blood Glucose',
          value: '91',
          unit: 'mg/dL',
          referenceRange: '70 - 99',
          uncertain: false,
          confirmed: true,
        },
        {
          id: 'm-3',
          markerName: 'Vitamin D (25-OH)',
          value: '24',
          unit: 'ng/mL',
          referenceRange: '30 - 100',
          uncertain: true,
          confirmed: true,
        },
      ],
      warnings: [],
      createdAt: '2026-11-16T08:00:00.000Z',
    },
  ],
  recommendations: null,
  trends: [
    {
      id: 'tr-1',
      date: '2026-09-28',
      weightKg: 69.2,
      bmi: 23.4,
      category: 'Normal weight',
    },
    {
      id: 'tr-2',
      date: '2026-10-15',
      weightKg: 68.5,
      bmi: 23.2,
      category: 'Normal weight',
    },
    {
      id: 'tr-3',
      date: '2026-11-02',
      weightKg: 68.0,
      bmi: 23.0,
      category: 'Normal weight',
    },
    {
      id: 'tr-4',
      date: '2026-11-20',
      weightKg: 67.5,
      bmi: 22.8,
      category: 'Normal weight',
    },
  ],
}

function readMockState(): MockWorkspaceState {
  try {
    const raw = sessionStorage.getItem(MOCK_STATE_KEY)
    if (!raw) return structuredClone(INITIAL_MOCK_STATE)
    return JSON.parse(raw) as MockWorkspaceState
  } catch {
    return structuredClone(INITIAL_MOCK_STATE)
  }
}

function writeMockState(state: MockWorkspaceState) {
  sessionStorage.setItem(MOCK_STATE_KEY, JSON.stringify(state))
}

const MOCK_FOOD_CATALOG = [
  {
    foodId: 'food-paneer-bowl',
    name: 'Grilled Paneer & Quinoa Salad',
    category: 'High-Protein Meal',
    dietaryTags: ['vegetarian', 'high-protein', 'gluten-free'],
    allergens: ['dairy'],
    calories: 380,
    proteinG: 24,
    carbsG: 34,
    fatG: 14,
    fiberG: 6.5,
    sugarG: 3.5,
    sodiumMg: 310,
  },
  {
    foodId: 'food-moong-chilla',
    name: 'Sprouted Moong Dal Chilla with Mint Chutney',
    category: 'Breakfast',
    dietaryTags: ['vegetarian', 'vegan', 'high-protein', 'gluten-free'],
    allergens: [],
    calories: 265,
    proteinG: 16,
    carbsG: 36,
    fatG: 5.5,
    fiberG: 7.2,
    sugarG: 2.1,
    sodiumMg: 240,
  },
  {
    foodId: 'food-greek-yogurt',
    name: 'Unsweetened Greek Yogurt with Chia & Berries',
    category: 'Snack',
    dietaryTags: ['vegetarian', 'high-protein', 'low-sugar', 'gluten-free'],
    allergens: ['dairy'],
    calories: 195,
    proteinG: 17,
    carbsG: 15,
    fatG: 6.2,
    fiberG: 4.8,
    sugarG: 6.0,
    sodiumMg: 68,
  },
  {
    foodId: 'food-peanut-smoothie',
    name: 'Peanut Butter Banana Protein Shake',
    category: 'Post-Workout',
    dietaryTags: ['vegetarian', 'high-protein'],
    allergens: ['peanuts', 'dairy'],
    calories: 340,
    proteinG: 22,
    carbsG: 32,
    fatG: 13,
    fiberG: 4.0,
    sugarG: 12.0,
    sodiumMg: 145,
  },
  {
    foodId: 'food-tofu-stirfry',
    name: 'Sesame Tofu & Broccoli Brown Rice Bowl',
    category: 'Dinner',
    dietaryTags: ['vegetarian', 'vegan', 'high-protein'],
    allergens: ['soy', 'sesame'],
    calories: 410,
    proteinG: 23,
    carbsG: 44,
    fatG: 14,
    fiberG: 7.5,
    sugarG: 4.2,
    sodiumMg: 390,
  },
  {
    foodId: 'food-grilled-salmon',
    name: 'Herb-Roasted Salmon with Steamed Asparagus',
    category: 'Dinner',
    dietaryTags: ['non-vegetarian', 'high-protein', 'low-carb', 'gluten-free'],
    allergens: ['fish'],
    calories: 360,
    proteinG: 32,
    carbsG: 8,
    fatG: 21,
    fiberG: 3.4,
    sugarG: 2.0,
    sodiumMg: 280,
  },
]

export async function fetchHealthProfile(): Promise<HealthProfile> {
  if (IS_MOCK_API) {
    return readMockState().profile
  }
  try {
    const { data } = await apiClient.get<{
      success: boolean
      data: HealthProfile
    }>('/profile')
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function saveHealthProfile(
  profile: HealthProfile,
): Promise<HealthProfile> {
  if (IS_MOCK_API) {
    const state = readMockState()
    const updated: HealthProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    }
    state.profile = updated
    writeMockState(state)
    return updated
  }
  try {
    const { data } = await apiClient.put<{
      success: boolean
      data: HealthProfile
    }>('/profile', profile)
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function recordBmiCalculation(
  heightCm: number,
  weightKg: number,
): Promise<BmiResult> {
  if (IS_MOCK_API) {
    const bmiRes = calculateBmiValue(heightCm, weightKg)
    const state = readMockState()
    state.profile = {
      ...state.profile,
      heightCm,
      weightKg,
      updatedAt: bmiRes.recordedAt,
    }
    state.trends.push({
      id: `tr-${Date.now()}`,
      date: bmiRes.recordedAt.slice(0, 10),
      weightKg,
      bmi: bmiRes.bmi,
      category: bmiRes.category,
    })
    writeMockState(state)
    return bmiRes
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: BmiResult
    }>('/health/bmi', { heightCm, weightKg })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function uploadFoodLabelScan(file: File): Promise<LabelScan> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 450))
    const state = readMockState()
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ')
    const extractedNutrition: NutritionFields = {
      productName: cleanName || 'Packaged Nutrition Product',
      servingSize: '30 g',
      calories: 140,
      proteinG: 6.5,
      carbohydratesG: 18.0,
      totalFatG: 4.2,
      saturatedFatG: 1.1,
      transFatG: null,
      totalSugarG: 4.5,
      addedSugarG: null,
      sodiumMg: 165,
    }
    const scan: LabelScan = {
      id: `scan-${Date.now()}`,
      status: 'draft',
      extractedNutrition,
      confirmedNutrition: null,
      ingredients: ['Whole oats', 'Almonds', 'Natural cocoa'],
      allergens: ['tree nuts'],
      scoreBreakdown: null,
      confidence: 0.89,
      warnings: [
        'Preview OCR mode: Trans fat and added sugar were not detected and remain null (never 0). Please review before confirming.',
      ],
      createdAt: new Date().toISOString(),
    }
    state.scans.unshift(scan)
    writeMockState(state)
    return scan
  }
  try {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await apiClient.post<{
      success: boolean
      data: { scan: LabelScan }
    }>('/nutriscan/scans', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data.scan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function uploadMultiFoodLabelScans(
  files: File[],
): Promise<LabelScan> {
  if (files.length === 1) {
    return uploadFoodLabelScan(files[0])
  }
  if (IS_MOCK_API) {
    return uploadFoodLabelScan(files[0])
  }
  try {
    const formData = new FormData()
    for (const file of files) {
      formData.append('images', file)
    }
    const { data } = await apiClient.post<{
      success: boolean
      data: { scan: LabelScan }
    }>('/nutriscan/scans/multi', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data.scan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function lookupBarcodeScan(barcode: string): Promise<LabelScan> {
  const clean = barcode.trim()
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 350))
    const state = readMockState()
    const scan: LabelScan = {
      id: `scan-barcode-${Date.now()}`,
      source: 'barcode',
      barcode: clean,
      status: 'draft',
      extractedNutrition: {
        productName: `Packaged Product (${clean})`,
        servingSize: '100 g',
        calories: 320,
        proteinG: 8.5,
        carbohydratesG: 54.0,
        totalFatG: 7.2,
        saturatedFatG: 2.1,
        transFatG: null,
        totalSugarG: 12.0,
        addedSugarG: null,
        sodiumMg: 190,
      },
      micronutrients: {
        vitaminA_ug: null,
        vitaminC_mg: 4.5,
        vitaminD_ug: null,
        calcium_mg: 80,
        iron_mg: 2.4,
        potassium_mg: 210,
      },
      confirmedNutrition: null,
      ingredients: ['Whole wheat flour', 'Vegetable oil', 'Sugar'],
      allergens: ['gluten'],
      scoreBreakdown: null,
      confidence: 1,
      warnings: [
        'Preview barcode mode: connect backend for live Open Food Facts lookup.',
      ],
      createdAt: new Date().toISOString(),
    }
    state.scans.unshift(scan)
    writeMockState(state)
    return scan
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { scan: LabelScan }
    }>('/nutriscan/barcode', { barcode: clean })
    return data.data.scan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function confirmFoodLabelScan(
  scanId: string,
  confirmedNutrition: NutritionFields,
  micronutrients?: MicronutrientFields,
  unreadableFields?: string[],
): Promise<LabelScan> {
  if (IS_MOCK_API) {
    const state = readMockState()
    const idx = state.scans.findIndex((s) => s.id === scanId)
    if (idx === -1) throw new Error('Scan not found.')
    const updated: LabelScan = {
      ...state.scans[idx],
      status: 'confirmed',
      confirmedNutrition,
      ...(micronutrients ? { micronutrients } : {}),
      ...(unreadableFields ? { unreadableFields } : {}),
      scoreBreakdown: computeLocalPreviewScore(confirmedNutrition),
    }
    state.scans[idx] = updated
    writeMockState(state)
    return updated
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { scan: LabelScan }
    }>(`/nutriscan/scans/${scanId}/confirm`, {
      confirmedNutrition,
      ...(micronutrients ? { micronutrients } : {}),
      ...(unreadableFields ? { unreadableFields } : {}),
    })
    return data.data.scan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function replaceFoodLabelScanImage(
  scanId: string,
  file: File,
): Promise<LabelScan> {
  if (IS_MOCK_API) {
    return uploadFoodLabelScan(file)
  }
  try {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await apiClient.post<{
      success: boolean
      data: { scan: LabelScan }
    }>(`/nutriscan/scans/${scanId}/replace-image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data.scan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function compareScannedProducts(
  scanIds: string[],
): Promise<ProductComparisonResult> {
  if (IS_MOCK_API) {
    const state = readMockState()
    const selected = state.scans.filter((s) => scanIds.includes(s.id))
    const ranked = [...selected].sort(
      (a, b) =>
        (b.scoreBreakdown?.score ?? 0) - (a.scoreBreakdown?.score ?? 0),
    )
    const winner = ranked[0] ?? null
    return {
      scans: selected,
      winnerScanId: winner?.id ?? null,
      summary: winner
        ? `${winner.confirmedNutrition?.productName ?? winner.extractedNutrition.productName ?? 'Top product'} scored highest (${winner.scoreBreakdown?.score ?? 'N/A'}/100) based on sugar, sodium, saturated fat, and protein balance.`
        : 'Select at least two confirmed scans to compare.',
    }
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: ProductComparisonResult
    }>('/nutriscan/compare', { scanIds })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function listScans(): Promise<LabelScan[]> {
  const trends = await fetchTrackingTrends('all')
  return trends.recentScans
}

export async function uploadLabReport(file: File): Promise<LabReport> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 450))
    const state = readMockState()
    const isPdf = file.name.toLowerCase().endsWith('.pdf')
    const report: LabReport = {
      id: `report-${Date.now()}`,
      fileName: file.name,
      reportDate: new Date().toISOString().slice(0, 10),
      status: 'draft',
      extractionMethod: isPdf ? 'pymupdf' : 'tesseract',
      markers: [
        {
          id: `mk-${Date.now()}-1`,
          markerName: 'HbA1c',
          value: '5.4',
          unit: '%',
          referenceRange: '4.0 - 5.6',
          uncertain: false,
          confirmed: false,
        },
        {
          id: `mk-${Date.now()}-2`,
          markerName: 'Total Cholesterol',
          value: '176',
          unit: 'mg/dL',
          referenceRange: '< 200',
          uncertain: false,
          confirmed: false,
        },
        {
          id: `mk-${Date.now()}-3`,
          markerName: 'Serum Ferritin',
          value: '48',
          unit: 'ng/mL',
          referenceRange: null,
          uncertain: true,
          confirmed: false,
        },
      ],
      warnings: [
        'Preview extraction mode: Reference range for Serum Ferritin was missing and preserved as null. Confirm values before saving.',
      ],
      createdAt: new Date().toISOString(),
    }
    state.reports.unshift(report)
    writeMockState(state)
    return report
  }
  try {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await apiClient.post<{
      success: boolean
      data: { report: LabReport }
    }>('/reports', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data.report
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function confirmLabReport(
  reportId: string,
  markers: LabMarker[],
  fileName?: string,
): Promise<LabReport> {
  if (IS_MOCK_API) {
    const state = readMockState()
    const idx = state.reports.findIndex((r) => r.id === reportId)
    if (idx === -1) throw new Error('Report not found.')
    const updated: LabReport = {
      ...state.reports[idx],
      ...(fileName ? { fileName } : {}),
      status: 'confirmed',
      markers: markers.map((m) => ({ ...m, confirmed: true })),
    }
    state.reports[idx] = updated
    writeMockState(state)
    return updated
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { report: LabReport }
    }>(`/reports/${reportId}/confirm`, {
      markers,
      ...(fileName ? { fileName } : {}),
    })
    return data.data.report
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function renameLabReport(
  reportId: string,
  fileName: string,
): Promise<LabReport> {
  const trimmed = fileName.trim()
  if (!trimmed) {
    throw new Error('Document name cannot be empty.')
  }
  if (IS_MOCK_API) {
    const state = readMockState()
    const idx = state.reports.findIndex((r) => r.id === reportId)
    if (idx === -1) throw new Error('Report not found.')
    const updated: LabReport = {
      ...state.reports[idx],
      fileName: trimmed,
    }
    state.reports[idx] = updated
    writeMockState(state)
    return updated
  }
  try {
    const { data } = await apiClient.patch<{
      success: boolean
      data: { report: LabReport }
    }>(`/reports/${reportId}`, { fileName: trimmed })
    return data.data.report
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function deleteLabReport(reportId: string): Promise<void> {
  if (IS_MOCK_API) {
    const state = readMockState()
    state.reports = state.reports.filter((r) => r.id !== reportId)
    writeMockState(state)
    return
  }
  try {
    await apiClient.delete(`/reports/${reportId}`)
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function generateRecommendations(
  dietaryFilter?: string,
  cuisine?: CuisineRegion | 'All',
): Promise<RecommendationResponse> {
  if (IS_MOCK_API) {
    const state = readMockState()
    const userAllergies = state.profile.allergies.map((a) => a.toLowerCase())
    const activePrefs = dietaryFilter
      ? [dietaryFilter.toLowerCase()]
      : state.profile.dietaryPreferences.map((p) => p.toLowerCase())

    const eligible = MOCK_FOOD_CATALOG.filter((food) => {
      const hasAllergen = food.allergens.some((a) =>
        userAllergies.includes(a.toLowerCase()),
      )
      if (hasAllergen) return false
      if (activePrefs.length === 0) return true
      return activePrefs.some((pref) => food.dietaryTags.includes(pref))
    }).map((food) => {
      const score = Math.min(
        98,
        Math.round(68 + food.proteinG * 0.9 + food.fiberG * 1.4 - food.sugarG),
      )
      return {
        ...food,
        score,
        reason: `Allergy-safe (excludes ${userAllergies.join(', ') || 'none'}) · ${food.proteinG}g protein & ${food.fiberG}g fiber per serving.`,
        aiExplanation: `Supports your ${state.profile.healthGoals.join(' & ') || 'daily nutrition'} goals while keeping added sugars moderate.`,
      }
    }).sort((a, b) => b.score - a.score)

    const result: RecommendationResponse = {
      id: `rec-${Date.now()}`,
      excludedAllergies: state.profile.allergies,
      appliedPreferences: activePrefs,
      items: eligible,
      createdAt: new Date().toISOString(),
    }
    state.recommendations = result
    writeMockState(state)
    return result
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: RecommendationResponse
    }>('/recommendations/generate', {
      dietaryFilter: dietaryFilter || undefined,
      cuisine: cuisine || undefined,
    })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function sendChatMessage(
  message: string,
  sessionId?: string | null,
  allowExternalProcessing = false,
  contextIds?: { scanId?: string; reportId?: string },
): Promise<ChatResponse> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 400))
    return {
      sessionId: sessionId || 'mock-chat-session-1',
      reply: `Preview nutrition guidance for "${message.trim()}": Focus on minimally processed whole foods, adequate protein, dietary fiber, and reading serving-size sodium/added-sugar lines on nutrition labels.`,
      sources: [
        {
          title: 'Healthy Diet Fact Sheet',
          organization: 'WHO',
          snippet:
            'Limit free sugars to less than 10% of total energy intake and keep salt intake under 5 g/day.',
        },
        {
          title: 'How to Understand and Use the Nutrition Facts Label',
          organization: 'FDA',
          snippet:
            'Check serving size first, compare % Daily Value for sodium and added sugars, and prioritize fiber.',
        },
      ],
      disclaimer:
        'General nutrition information only — not medical diagnosis or treatment.',
    }
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: ChatResponse
    }>('/chat', {
      sessionId: sessionId ?? undefined,
      message,
      allowExternalProcessing,
      scanId: contextIds?.scanId || undefined,
      reportId: contextIds?.reportId || undefined,
    })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function fetchOllamaAgentStatus(): Promise<OllamaAgentStatus> {
  if (IS_MOCK_API) {
    return {
      available: true,
      baseUrl: 'http://localhost:11434',
      model: 'gemma3:1b',
      installedModels: ['gemma3:1b'],
      supportedLanguages: ['en', 'kn', 'hi'],
    }
  }
  try {
    const { data } = await apiClient.get<{
      success: boolean
      data: OllamaAgentStatus
    }>('/ollama-agent/status')
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function sendOllamaAgentMessage(
  message: string,
  language: OllamaLanguage = 'en',
  sessionId?: string | null,
  contextIds?: { scanId?: string; reportId?: string },
): Promise<OllamaAgentResponse> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    const replyByLang: Record<OllamaLanguage, string> = {
      en: `Local Ollama preview: Focus on low added sugar and balanced fiber for "${message.trim()}".`,
      kn: `ಸ್ಥಳೀಯ Ollama ಮುನ್ನೋಟ: "${message.trim()}" ಕುರಿತು ಕಡಿಮೆ ಸಕ್ಕರೆ ಮತ್ತು ಹೆಚ್ಚಿನ ನಾರಿನಂಶದ ಆಹಾರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.`,
      hi: `स्थानीय Ollama पूर्वावलोकन: "${message.trim()}" के लिए कम चीनी और अधिक फाइबर वाला भोजन चुनें।`,
    }
    return {
      sessionId: sessionId || 'mock-ollama-session-1',
      reply: replyByLang[language],
      language,
      modelUsed: 'gemma3:1b',
      responseTimeMs: 180,
      usedOllama: true,
      sources: [],
      disclaimer:
        'General nutrition information only — not medical diagnosis or treatment.',
    }
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: OllamaAgentResponse
    }>('/ollama-agent/chat', {
      sessionId: sessionId ?? undefined,
      message,
      language,
      scanId: contextIds?.scanId || undefined,
      reportId: contextIds?.reportId || undefined,
    })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function fetchOllamaScanGrade(
  scanId: string,
  language: OllamaLanguage = 'en',
): Promise<OllamaAgentResponse> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    return {
      reply:
        language === 'kn'
          ? 'ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ B — ಮಧ್ಯಮ ಸಕ್ಕರೆ ಪ್ರಮಾಣವಿದೆ.'
          : language === 'hi'
            ? 'न्यूट्री-ग्रेड B — इसमें मध्यम चीनी है।'
            : 'Nutri-Grade B — Good choice with moderate sugar.',
      language,
      modelUsed: 'gemma3:1b',
      responseTimeMs: 180,
      usedOllama: true,
      nutriGrade: { grade: 'B', score: 75, sugarPercent: 4 },
      sources: [],
      disclaimer:
        'General nutrition information only — not medical diagnosis or treatment.',
    }
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: OllamaAgentResponse
    }>('/ollama-agent/scan-grade', { scanId, language })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function fetchTrackingTrends(
  range: '30d' | '90d' | 'all' = 'all',
): Promise<TrackingTrends> {
  if (IS_MOCK_API) {
    const state = readMockState()
    return {
      bmiHistory: state.trends,
      weightHistory: state.trends,
      recentScans: state.scans,
      recentReports: state.reports,
    }
  }
  try {
    const { data } = await apiClient.get<{
      success: boolean
      data: TrackingTrends
    }>('/tracking/trends', { params: { range } })
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function submitScanFeedback(
  scanId: string,
  helpful: boolean,
  comment?: string,
): Promise<void> {
  if (IS_MOCK_API) return
  try {
    await apiClient.post('/feedback/scan', { scanId, helpful, comment })
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function submitAiResponseFeedback(payload: {
  sessionId?: string
  messageIndex?: number
  query: string
  helpful: boolean
  comment?: string
}): Promise<void> {
  if (IS_MOCK_API) return
  try {
    await apiClient.post('/feedback/ai-response', payload)
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function submitRecommendationFeedback(payload: {
  foodId: string
  foodName: string
  helpful: boolean
  comment?: string
}): Promise<void> {
  if (IS_MOCK_API) return
  try {
    await apiClient.post('/feedback/recommendation', payload)
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export interface FeedbackSummary {
  counts: {
    scanFeedback: number
    extractionCorrections: number
    aiFeedback: number
    recommendationFeedback: number
  }
  recentCorrections: Array<{
    id: string
    scanId: string
    field: string
    extractedValue: string | number | null
    correctedValue: string | number | null
    status: 'corrected' | 'unreadable'
    createdAt: string
  }>
}

export async function fetchFeedbackSummary(): Promise<FeedbackSummary> {
  if (IS_MOCK_API) {
    return {
      counts: {
        scanFeedback: 0,
        extractionCorrections: 0,
        aiFeedback: 0,
        recommendationFeedback: 0,
      },
      recentCorrections: [],
    }
  }
  try {
    const { data } = await apiClient.get<{
      success: boolean
      data: FeedbackSummary
    }>('/feedback/summary')
    return data.data
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function generateMealPlan(options?: {
  dateKey?: string
  cuisine?: CuisineRegion
}): Promise<MealPlan> {
  if (IS_MOCK_API) {
    throw new Error('Connect backend to generate allergy-safe meal plans.')
  }
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { plan: MealPlan }
    }>('/meal-plans/generate', options ?? {})
    return data.data.plan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function listMealPlans(): Promise<MealPlan[]> {
  if (IS_MOCK_API) return []
  try {
    const { data } = await apiClient.get<{
      success: boolean
      data: { plans: MealPlan[] }
    }>('/meal-plans')
    return data.data.plans
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function swapMealSlot(
  planId: string,
  slot: MealSlotKey,
): Promise<MealPlan> {
  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { plan: MealPlan }
    }>(`/meal-plans/${planId}/swap`, { slot })
    return data.data.plan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function editMealSlot(
  planId: string,
  payload: {
    slot: MealSlotKey
    name: string
    calories: number
    ingredients?: string[]
  },
): Promise<MealPlan> {
  try {
    const { data } = await apiClient.patch<{
      success: boolean
      data: { plan: MealPlan }
    }>(`/meal-plans/${planId}/meal`, payload)
    return data.data.plan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function toggleGroceryItem(
  planId: string,
  index: number,
): Promise<MealPlan> {
  try {
    const { data } = await apiClient.patch<{
      success: boolean
      data: { plan: MealPlan }
    }>(`/meal-plans/${planId}/grocery`, { index })
    return data.data.plan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function updateMealPlan(
  planId: string,
  payload: { title?: string; dateKey?: string },
): Promise<MealPlan> {
  try {
    const { data } = await apiClient.patch<{
      success: boolean
      data: { plan: MealPlan }
    }>(`/meal-plans/${planId}`, payload)
    return data.data.plan
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function deleteMealPlan(planId: string): Promise<void> {
  try {
    await apiClient.delete(`/meal-plans/${planId}`)
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function deleteFoodLabelScan(scanId: string): Promise<void> {
  if (IS_MOCK_API) {
    const state = readMockState()
    state.scans = state.scans.filter((s) => s.id !== scanId)
    writeMockState(state)
    return
  }
  try {
    await apiClient.delete(`/nutriscan/scans/${scanId}`)
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}
