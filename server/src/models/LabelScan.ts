import mongoose, { Schema, type Document, type Types } from 'mongoose'
import type { MicronutrientFields } from '../integrations/openFoodFactsClient.js'
import type {
  IngredientIntelligence,
  NutritionFieldSet,
  ScoreBreakdown,
  TrustScoreResult,
} from '../utils/healthLogic.js'

export interface ImageQualityRecord {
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

export interface ILabelScan extends Document {
  userId: Types.ObjectId
  source: 'ocr' | 'barcode'
  barcode: string | null
  status: 'draft' | 'confirmed'
  extractedNutrition: NutritionFieldSet
  confirmedNutrition: NutritionFieldSet | null
  micronutrients: MicronutrientFields | null
  ingredients: string[]
  allergens: string[]
  scoreBreakdown: ScoreBreakdown | null
  confidence: number | null
  fieldConfidence?: Record<string, number>
  fieldStatus?: Record<string, 'high' | 'low' | 'missing' | 'corrected' | 'unreadable'>
  rawOcrText?: string | null
  imageQuality?: ImageQualityRecord[]
  imageCount?: number
  unreadableFields?: string[]
  userCorrectedFields?: string[]
  trustScore?: TrustScoreResult | null
  ingredientIntelligence?: IngredientIntelligence | null
  warnings: string[]
  createdAt: Date
  updatedAt: Date
}

const nutritionFieldsSchema = new Schema<NutritionFieldSet>(
  {
    brand: { type: String, default: null },
    productName: { type: String, default: null },
    servingSize: { type: String, default: null },
    calories: { type: Number, default: null },
    proteinG: { type: Number, default: null },
    carbohydratesG: { type: Number, default: null },
    dietaryFiberG: { type: Number, default: null },
    totalFatG: { type: Number, default: null },
    saturatedFatG: { type: Number, default: null },
    transFatG: { type: Number, default: null },
    totalSugarG: { type: Number, default: null },
    addedSugarG: { type: Number, default: null },
    sodiumMg: { type: Number, default: null },
  },
  { _id: false },
)

const micronutrientsSchema = new Schema<MicronutrientFields>(
  {
    vitaminA_ug: { type: Number, default: null },
    vitaminC_mg: { type: Number, default: null },
    vitaminD_ug: { type: Number, default: null },
    calcium_mg: { type: Number, default: null },
    iron_mg: { type: Number, default: null },
    potassium_mg: { type: Number, default: null },
  },
  { _id: false },
)

const labelScanSchema = new Schema<ILabelScan>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    source: { type: String, enum: ['ocr', 'barcode'], default: 'ocr' },
    barcode: { type: String, default: null },
    status: { type: String, enum: ['draft', 'confirmed'], default: 'draft' },
    extractedNutrition: { type: nutritionFieldsSchema, required: true },
    confirmedNutrition: { type: nutritionFieldsSchema, default: null },
    micronutrients: { type: micronutrientsSchema, default: null },
    ingredients: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    scoreBreakdown: {
      type: Schema.Types.Mixed,
      default: null,
    },
    confidence: { type: Number, default: null },
    fieldConfidence: { type: Schema.Types.Mixed, default: {} },
    fieldStatus: { type: Schema.Types.Mixed, default: {} },
    rawOcrText: { type: String, default: null },
    imageQuality: { type: [Schema.Types.Mixed], default: [] },
    imageCount: { type: Number, default: 1 },
    unreadableFields: { type: [String], default: [] },
    userCorrectedFields: { type: [String], default: [] },
    trustScore: { type: Schema.Types.Mixed, default: null },
    ingredientIntelligence: { type: Schema.Types.Mixed, default: null },
    warnings: { type: [String], default: [] },
  },
  { timestamps: true },
)

labelScanSchema.index({ userId: 1, createdAt: -1 })

export const LabelScanModel = mongoose.model<ILabelScan>(
  'LabelScan',
  labelScanSchema,
)
