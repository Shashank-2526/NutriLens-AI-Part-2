export type BmiCategory =
  | 'Underweight'
  | 'Normal weight'
  | 'Overweight'
  | 'Obesity'

export interface BmiComputation {
  bmi: number
  category: BmiCategory
  disclaimer: string
}

export function calculateBmi(
  heightCm: number,
  weightKg: number,
): BmiComputation {
  if (heightCm <= 0 || weightKg <= 0) {
    throw new Error('Height and weight must be positive values.')
  }
  const heightM = heightCm / 100
  const raw = weightKg / (heightM * heightM)
  const bmi = Math.round(raw * 10) / 10

  let category: BmiCategory = 'Normal weight'
  if (bmi < 18.5) category = 'Underweight'
  else if (bmi < 25) category = 'Normal weight'
  else if (bmi < 30) category = 'Overweight'
  else category = 'Obesity'

  return {
    bmi,
    category,
    disclaimer:
      'BMI is a general screening measure and does not diagnose body composition or medical conditions.',
  }
}

export interface NutritionFieldSet {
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

export interface ScoreAdjustment {
  nutrient: string
  delta: number
  reason: string
}

export interface ScoreBreakdown {
  score: number
  baseScore: number
  servingBasis: string
  grade: 'A' | 'B' | 'C' | 'D'
  adjustments: ScoreAdjustment[]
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

const TRUST_CORE_FIELDS: Array<keyof NutritionFieldSet> = [
  'servingSize',
  'calories',
  'proteinG',
  'carbohydratesG',
  'dietaryFiberG',
  'totalFatG',
  'saturatedFatG',
  'totalSugarG',
  'sodiumMg',
]

export function computeTrustScore(params: {
  nutrition: NutritionFieldSet
  confidence: number | null
  fieldStatus?: Record<string, string>
  userCorrectedFields?: string[]
  unreadableFields?: string[]
  verificationStatus: 'draft' | 'confirmed'
}): TrustScoreResult {
  const {
    nutrition,
    confidence,
    fieldStatus = {},
    userCorrectedFields = [],
    unreadableFields = [],
    verificationStatus,
  } = params

  const missingFields: string[] = []
  const uncertainFields: string[] = []
  let extractedCount = 0

  for (const key of TRUST_CORE_FIELDS) {
    const val = nutrition[key]
    if (val === null || val === undefined || val === '') {
      missingFields.push(String(key))
    } else {
      extractedCount += 1
      if (fieldStatus[String(key)] === 'low') {
        uncertainFields.push(String(key))
      }
    }
  }

  const ocrConfidencePct = Math.round((confidence ?? 0) * 100)
  const coverageRatio = extractedCount / TRUST_CORE_FIELDS.length
  let score = Math.round(coverageRatio * 55 + (ocrConfidencePct / 100) * 30)
  if (verificationStatus === 'confirmed') score += 15
  score -= uncertainFields.length * 4
  score -= unreadableFields.length * 3
  score = Math.max(0, Math.min(100, score))

  const level: 'High' | 'Moderate' | 'Low' =
    score >= 75 ? 'High' : score >= 45 ? 'Moderate' : 'Low'

  return {
    score,
    level,
    ocrConfidencePct,
    extractedCount,
    totalCoreFields: TRUST_CORE_FIELDS.length,
    missingFields,
    uncertainFields,
    userCorrectedFields,
    unreadableFields,
    verificationStatus,
  }
}

/**
 * Deterministic nutrition score calculation. Missing values remain null and are never scored as 0.
 */
export function calculateNutritionScore(
  fields: NutritionFieldSet,
): ScoreBreakdown {
  const baseScore = 75
  let score = baseScore
  const servingBasis = fields.servingSize?.trim() || 'Per serving (unspecified)'
  const adjustments: ScoreAdjustment[] = []
  const positives: string[] = []
  const concerns: string[] = []
  const missingFields: string[] = []

  const checked: Array<[keyof NutritionFieldSet, string]> = [
    ['calories', 'Calories'],
    ['proteinG', 'Protein'],
    ['dietaryFiberG', 'Dietary Fiber'],
    ['totalSugarG', 'Total Sugar'],
    ['saturatedFatG', 'Saturated Fat'],
    ['sodiumMg', 'Sodium'],
  ]

  for (const [key, label] of checked) {
    if (fields[key] === null || fields[key] === undefined) {
      missingFields.push(label)
    }
  }

  if (fields.proteinG !== null && fields.proteinG !== undefined) {
    if (fields.proteinG >= 10) {
      score += 12
      adjustments.push({
        nutrient: 'Protein',
        delta: 12,
        reason: `Strong protein (${fields.proteinG} g)`,
      })
      positives.push(`Strong protein content (${fields.proteinG} g)`)
    } else if (fields.proteinG >= 5) {
      score += 6
      adjustments.push({
        nutrient: 'Protein',
        delta: 6,
        reason: `Moderate protein (${fields.proteinG} g)`,
      })
      positives.push(`Moderate protein (${fields.proteinG} g)`)
    }
  }

  if (fields.dietaryFiberG !== null && fields.dietaryFiberG !== undefined) {
    if (fields.dietaryFiberG >= 4) {
      score += 8
      adjustments.push({
        nutrient: 'Dietary Fiber',
        delta: 8,
        reason: `Good dietary fiber (${fields.dietaryFiberG} g)`,
      })
      positives.push(`Good dietary fiber (${fields.dietaryFiberG} g)`)
    } else if (fields.dietaryFiberG >= 2) {
      score += 4
      adjustments.push({
        nutrient: 'Dietary Fiber',
        delta: 4,
        reason: `Moderate fiber (${fields.dietaryFiberG} g)`,
      })
      positives.push(`Moderate fiber (${fields.dietaryFiberG} g)`)
    }
  }

  if (fields.totalSugarG !== null && fields.totalSugarG !== undefined) {
    if (fields.totalSugarG > 15) {
      score -= 18
      adjustments.push({
        nutrient: 'Total Sugar',
        delta: -18,
        reason: `High total sugar (${fields.totalSugarG} g)`,
      })
      concerns.push(`High total sugar (${fields.totalSugarG} g)`)
    } else if (fields.totalSugarG <= 5) {
      score += 8
      adjustments.push({
        nutrient: 'Total Sugar',
        delta: 8,
        reason: `Low sugar (${fields.totalSugarG} g)`,
      })
      positives.push(`Low sugar (${fields.totalSugarG} g)`)
    }
  }

  if (fields.saturatedFatG !== null && fields.saturatedFatG > 5) {
    score -= 12
    adjustments.push({
      nutrient: 'Saturated Fat',
      delta: -12,
      reason: `Elevated saturated fat (${fields.saturatedFatG} g)`,
    })
    concerns.push(`Elevated saturated fat (${fields.saturatedFatG} g)`)
  }

  if (fields.transFatG !== null && fields.transFatG > 0) {
    score -= 15
    adjustments.push({
      nutrient: 'Trans Fat',
      delta: -15,
      reason: `Contains trans fat (${fields.transFatG} g)`,
    })
    concerns.push(`Contains trans fat (${fields.transFatG} g)`)
  }

  if (fields.sodiumMg !== null && fields.sodiumMg !== undefined) {
    if (fields.sodiumMg > 400) {
      score -= 14
      adjustments.push({
        nutrient: 'Sodium',
        delta: -14,
        reason: `High sodium (${fields.sodiumMg} mg)`,
      })
      concerns.push(`High sodium (${fields.sodiumMg} mg)`)
    } else if (fields.sodiumMg <= 140) {
      score += 6
      adjustments.push({
        nutrient: 'Sodium',
        delta: 6,
        reason: `Low sodium (${fields.sodiumMg} mg)`,
      })
      positives.push(`Low sodium (${fields.sodiumMg} mg)`)
    }
  }

  const clamped = Math.max(0, Math.min(100, score))
  const grade: ScoreBreakdown['grade'] =
    clamped >= 80 ? 'A' : clamped >= 65 ? 'B' : clamped >= 45 ? 'C' : 'D'

  return {
    score: clamped,
    baseScore,
    servingBasis,
    grade,
    adjustments,
    positives,
    concerns,
    missingFields,
  }
}

const ATTENTION_INGREDIENT_RULES: Array<{ pattern: RegExp; label: string; reason: string }> = [
  { pattern: /\bpalm\s*oil\b/i, label: 'Palm oil', reason: 'High in saturated fat' },
  { pattern: /hydrogenated/i, label: 'Hydrogenated fats', reason: 'May contain trans fats' },
  { pattern: /\bmaltodextrin\b/i, label: 'Maltodextrin', reason: 'High-glycemic refined starch' },
  {
    pattern: /\b(aspartame|sucralose|acesulfame|saccharin)\b/i,
    label: 'Artificial sweeteners',
    reason: 'Non-nutritive synthetic sweetener',
  },
  {
    pattern: /\bhigh\s*fructose\s*corn\s*syrup\b/i,
    label: 'High fructose corn syrup',
    reason: 'Concentrated added sugar',
  },
]

export function analyzeIngredientsAndSuitability(params: {
  ingredients: string[]
  allergens: string[]
  userAllergies?: string[]
  dietaryPreferences?: string[]
}): IngredientIntelligence {
  const {
    ingredients,
    allergens,
    userAllergies = [],
    dietaryPreferences = [],
  } = params

  const joined = ingredients.join(' , ').toLowerCase()
  const attentionIngredients: Array<{ ingredient: string; reason: string }> = []
  for (const rule of ATTENTION_INGREDIENT_RULES) {
    if (rule.pattern.test(joined)) {
      attentionIngredients.push({ ingredient: rule.label, reason: rule.reason })
    }
  }

  const normalizedUserAllergies = userAllergies
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean)
  const allergenWarnings: string[] = []
  for (const allergy of normalizedUserAllergies) {
    const inAllergens = allergens.some((a) => a.toLowerCase().includes(allergy))
    const inIngredients = joined.includes(allergy)
    if (inAllergens || inIngredients) {
      allergenWarnings.push(`Matches your profile allergy: ${allergy}`)
    }
  }

  const dietaryConflicts: string[] = []
  const prefs = new Set(dietaryPreferences.map((p) => p.trim().toLowerCase()))
  if (prefs.has('vegan')) {
    if (/\b(milk|whey|casein|butter|ghee|honey|egg|dairy|cheese|paneer)\b/i.test(joined) || allergens.some((a) => /milk|dairy|egg/i.test(a))) {
      dietaryConflicts.push('Contains animal-derived ingredients (conflicts with Vegan)')
    }
  }
  if (prefs.has('vegetarian')) {
    if (/\b(gelatin|chicken|beef|pork|fish|meat|lard|anchovy)\b/i.test(joined)) {
      dietaryConflicts.push('Contains non-vegetarian ingredients')
    }
  }
  if (prefs.has('gluten-free')) {
    if (/\b(wheat|barley|rye|malt|gluten|maida)\b/i.test(joined) || allergens.some((a) => /wheat|gluten/i.test(a))) {
      dietaryConflicts.push('Contains gluten-source grains (conflicts with Gluten-free)')
    }
  }

  const personalSuitability: IngredientIntelligence['personalSuitability'] =
    allergenWarnings.length > 0
      ? 'Avoid'
      : dietaryConflicts.length > 0 || attentionIngredients.length > 0
        ? 'Caution'
        : 'Suitable'

  return {
    personalSuitability,
    attentionIngredients,
    allergenWarnings,
    dietaryConflicts,
  }
}

export interface FoodCandidate {
  foodId: string
  name: string
  category: string
  cuisine?: 'Indian' | 'Western' | 'European' | 'American'
  dietaryTags: string[]
  allergens: string[]
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  fiberG: number
  sugarG: number
  sodiumMg: number
}

export interface RankedFood extends FoodCandidate {
  score: number
  reason: string
}

/**
 * Deterministic allergy-safe recommendation filtering and ranking.
 */
export function rankAllergySafeFoods(
  catalog: FoodCandidate[],
  userAllergies: string[],
  preferences: string[],
  healthGoals: string[],
): RankedFood[] {
  const allergySet = new Set(userAllergies.map((a) => a.trim().toLowerCase()))
  const prefList = preferences.map((p) => p.trim().toLowerCase()).filter(Boolean)

  return catalog
    .filter((food) => {
      const conflicts = food.allergens.some((allergen) =>
        allergySet.has(allergen.trim().toLowerCase()),
      )
      if (conflicts) return false
      if (prefList.length === 0) return true
      return prefList.some((pref) =>
        food.dietaryTags.map((t) => t.toLowerCase()).includes(pref),
      )
    })
    .map((food) => {
      let score = 68 + food.proteinG * 0.9 + food.fiberG * 1.4 - food.sugarG
      if (
        healthGoals.some((g) => g.toLowerCase().includes('muscle')) &&
        food.proteinG >= 18
      ) {
        score += 5
      }
      const rounded = Math.max(10, Math.min(99, Math.round(score)))
      const excludedNote =
        userAllergies.length > 0 ? userAllergies.join(', ') : 'none listed'
      return {
        ...food,
        score: rounded,
        reason: `Allergy-safe (excludes ${excludedNote}) · ${food.proteinG}g protein and ${food.fiberG}g fiber per serving.`,
      }
    })
    .sort((a, b) => b.score - a.score)
}
