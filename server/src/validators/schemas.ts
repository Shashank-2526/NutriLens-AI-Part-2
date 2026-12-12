import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  password: z
    .string()
    .min(8)
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/\d/, 'Password must contain at least one number'),
})

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
})

export const updateProfileSchema = z.object({
  age: z.number().int().min(10).max(120).nullable().optional(),
  heightCm: z.number().min(80).max(250).nullable().optional(),
  weightKg: z.number().min(20).max(300).nullable().optional(),
  activityLevel: z
    .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
    .optional(),
  dietaryPreferences: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  allergies: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  healthGoals: z.array(z.string().trim().min(1).max(80)).max(15).optional(),
})

export const bmiSchema = z.object({
  heightCm: z.number().min(80).max(250),
  weightKg: z.number().min(20).max(300),
})

const nullableNonNegative = z.number().min(0).max(100000).nullable()

export const confirmScanSchema = z.object({
  confirmedNutrition: z.object({
    brand: z.string().trim().min(1).max(120).nullable().optional(),
    productName: z.string().trim().min(1).max(150).nullable(),
    servingSize: z.string().trim().min(1).max(60).nullable(),
    calories: nullableNonNegative,
    proteinG: nullableNonNegative,
    carbohydratesG: nullableNonNegative,
    dietaryFiberG: nullableNonNegative.optional(),
    totalFatG: nullableNonNegative,
    saturatedFatG: nullableNonNegative,
    transFatG: nullableNonNegative,
    totalSugarG: nullableNonNegative,
    addedSugarG: nullableNonNegative,
    sodiumMg: nullableNonNegative,
  }),
  micronutrients: z
    .object({
      vitaminA_ug: nullableNonNegative,
      vitaminC_mg: nullableNonNegative,
      vitaminD_ug: nullableNonNegative,
      calcium_mg: nullableNonNegative,
      iron_mg: nullableNonNegative,
      potassium_mg: nullableNonNegative,
    })
    .optional(),
  unreadableFields: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
})

export const compareScansSchema = z.object({
  scanIds: z.array(z.string().trim().min(1)).min(2).max(4),
})

export const barcodeLookupSchema = z.object({
  barcode: z
    .string()
    .trim()
    .regex(/^\d{8,14}$/, 'Barcode must be 8 to 14 digits (EAN/UPC).'),
})

export const generateRecommendationsSchema = z.object({
  dietaryFilter: z.string().trim().max(50).optional(),
  cuisine: z
    .enum(['Indian', 'Western', 'European', 'American', 'All'])
    .optional(),
})

export const confirmReportSchema = z.object({
  fileName: z.string().trim().min(1).max(200).optional(),
  markers: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        markerName: z.string().trim().min(1).max(120),
        value: z.string().trim().max(60).nullable(),
        unit: z.string().trim().max(40).nullable(),
        referenceRange: z.string().trim().max(80).nullable(),
        uncertain: z.boolean().optional(),
      }),
    )
    .min(0)
    .max(100),
})

export const renameReportSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1, 'Document name is required.')
    .max(200, 'Document name must be 200 characters or less.'),
})

export const chatSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  message: z.string().trim().min(1).max(800),
  allowExternalProcessing: z.boolean().default(false),
  scanId: z.string().trim().min(1).optional(),
  reportId: z.string().trim().min(1).optional(),
})

export const ollamaAgentChatSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  message: z.string().trim().min(1).max(800),
  language: z.enum(['en', 'kn', 'hi']).default('en'),
  scanId: z.string().trim().min(1).optional(),
  reportId: z.string().trim().min(1).optional(),
})

export const ollamaScanGradeSchema = z.object({
  scanId: z.string().trim().min(1),
  language: z.enum(['en', 'kn', 'hi']).default('en'),
})

export const scanFeedbackSchema = z.object({
  scanId: z.string().trim().min(1),
  helpful: z.boolean(),
  reason: z.string().trim().max(120).optional(),
  comment: z.string().trim().max(500).optional(),
})

export const aiFeedbackSchema = z.object({
  sessionId: z.string().trim().min(1).optional(),
  messageIndex: z.number().int().min(0).optional(),
  query: z.string().trim().min(1).max(800),
  helpful: z.boolean(),
  comment: z.string().trim().max(500).optional(),
})

export const recommendationFeedbackSchema = z.object({
  foodId: z.string().trim().min(1).max(120),
  foodName: z.string().trim().min(1).max(160),
  helpful: z.boolean(),
  comment: z.string().trim().max(500).optional(),
})
