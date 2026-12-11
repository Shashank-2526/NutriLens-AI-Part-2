export interface ApiErrorDetail {
  field?: string
  message: string
}

export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: ApiErrorDetail[]
  }
}

export interface AuthUser {
  id: string
  name: string
  email: string
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
}

export interface AuthResult {
  user: AuthUser
  token: string | null
  isMock: boolean
}

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active'

export interface HealthProfile {
  age: number | null
  heightCm: number | null
  weightKg: number | null
  activityLevel: ActivityLevel
  dietaryPreferences: string[]
  allergies: string[]
  healthGoals: string[]
  updatedAt?: string
}

export interface BmiResult {
  bmi: number
  category: 'Underweight' | 'Normal weight' | 'Overweight' | 'Obesity'
  disclaimer: string
  recordedAt: string
}

export interface NutritionFields {
  brand?: string | null
  productName: string | null
  servingSize: string | null
  calories: number | null
  proteinG: number | null
  carbohydratesG: number | null
  dietaryFiberG?: number | null
  totalFatG: number | null
  saturatedFatG: number | null
  transFatG: number | null
  totalSugarG: number | null
  addedSugarG: number | null
  sodiumMg: number | null
}

export interface NutritionScoreAdjustment {
  nutrient: string
  delta: number
  reason: string
}

export interface NutritionScoreBreakdown {
  score: number
  baseScore?: number
  servingBasis?: string
  grade: 'A' | 'B' | 'C' | 'D'
  adjustments?: NutritionScoreAdjustment[]
  positives: string[]
  concerns: string[]
  missingFields: string[]
}

export interface IngredientIntelligence {
  personalSuitability: 'Suitable' | 'Caution' | 'Avoid'
  attentionIngredients: Array<{ ingredient: string; reason: string }>
  allergenWarnings: string[]
  dietaryConflicts: string[]
}

export interface MicronutrientFields {
  vitaminA_ug: number | null
  vitaminC_mg: number | null
  vitaminD_ug: number | null
  calcium_mg: number | null
  iron_mg: number | null
  potassium_mg: number | null
}

export interface ImageQualityResult {
  filename: string
  isAcceptable: boolean
  width: number
  height: number
  blurScore: number
  brightness: number
  glareRatio: number
  issues: string[]
  suggestions: string[]
}

export interface TrustScoreResult {
  score: number
  level: 'High' | 'Moderate' | 'Low'
  ocrConfidencePct: number
  extractedCount: number
  totalCoreFields: number
  missingFields: string[]
  uncertainFields: string[]
  userCorrectedFields: string[]
  unreadableFields: string[]
  verificationStatus: 'draft' | 'confirmed'
}

export interface LabelScan {
  id: string
  source?: 'ocr' | 'barcode'
  barcode?: string | null
  status: 'draft' | 'confirmed'
  extractedNutrition: NutritionFields
  confirmedNutrition: NutritionFields | null
  micronutrients?: MicronutrientFields | null
  ingredients: string[]
  allergens: string[]
  scoreBreakdown: NutritionScoreBreakdown | null
  confidence: number | null
  fieldConfidence?: Record<string, number>
  fieldStatus?: Record<string, 'high' | 'low' | 'missing' | 'corrected' | 'unreadable'>
  rawOcrText?: string | null
  imageQuality?: ImageQualityResult[]
  imageCount?: number
  unreadableFields?: string[]
  userCorrectedFields?: string[]
  trustScore?: TrustScoreResult | null
  ingredientIntelligence?: IngredientIntelligence | null
  warnings: string[]
  createdAt: string
}

export interface ProductComparisonResult {
  scans: LabelScan[]
  winnerScanId: string | null
  summary: string
}

export interface LabMarker {
  id: string
  markerName: string
  value: string | null
  unit: string | null
  referenceRange: string | null
  uncertain: boolean
  confirmed: boolean
}

export interface LabReport {
  id: string
  fileName: string
  reportDate: string | null
  status: 'draft' | 'confirmed'
  extractionMethod: 'pymupdf' | 'tesseract' | 'manual'
  markers: LabMarker[]
  warnings: string[]
  createdAt: string
}

export type CuisineRegion = 'Indian' | 'Western' | 'European' | 'American'

export interface RecommendedFood {
  foodId: string
  name: string
  category: string
  cuisine?: CuisineRegion
  dietaryTags: string[]
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  sugarG: number
  sodiumMg: number
  score: number
  reason: string
  aiExplanation?: string | null
}

export interface RecommendationResponse {
  id: string
  excludedAllergies: string[]
  appliedPreferences: string[]
  items: RecommendedFood[]
  createdAt: string
}

export interface ChatSource {
  title: string
  organization: string
  snippet: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: ChatSource[]
  createdAt: string
}

export interface ChatResponse {
  sessionId: string
  reply: string
  sources: ChatSource[]
  disclaimer: string
}

export type OllamaLanguage = 'en' | 'kn' | 'hi'

export interface NutriGradeLabelInfo {
  grade: 'A' | 'B' | 'C' | 'D'
  score?: number | null
  sugarPercent?: number | null
  totalSugarG?: number | null
  servingSize?: string | null
  productName?: string | null
}

export interface OllamaAgentStatus {
  available: boolean
  baseUrl: string
  model: string
  installedModels: string[]
  supportedLanguages: string[]
}

export interface OllamaAgentResponse {
  sessionId?: string
  reply: string
  language: OllamaLanguage
  modelUsed: string
  responseTimeMs: number
  usedOllama: boolean
  nutriGrade?: NutriGradeLabelInfo | null
  sources: ChatSource[]
  disclaimer: string
}

export interface TrackingPoint {
  id: string
  date: string
  weightKg: number
  bmi: number
  category: string
}

export interface TrackingTrends {
  bmiHistory: TrackingPoint[]
  weightHistory: TrackingPoint[]
  recentScans: LabelScan[]
  recentReports: LabReport[]
}

export type MealSlotKey = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

export interface PlannedMealItem {
  foodId: string
  name: string
  category: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  allergens: string[]
  ingredients: string[]
}

export interface GroceryListItem {
  item: string
  checked: boolean
}

export interface MealPlan {
  id: string
  title: string
  dateKey?: string
  cuisine?: CuisineRegion
  meals: Record<MealSlotKey, PlannedMealItem>
  groceryList: GroceryListItem[]
  totalCalories: number
  createdAt: string
}
