import type { NextFunction, Response } from 'express'
import { explainNutritionWithAi } from '../integrations/aiServiceClient.js'
import { FoodModel } from '../models/Food.js'
import { HealthProfileModel } from '../models/HealthProfile.js'
import { RecommendationModel } from '../models/Recommendation.js'
import { ensureFoodCatalogSeeded } from '../services/foodCatalogSeed.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import { rankAllergySafeFoods } from '../utils/healthLogic.js'
import { generateRecommendationsSchema } from '../validators/schemas.js'

export async function generateRecommendations(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = generateRecommendationsSchema.parse(req.body ?? {})
    await ensureFoodCatalogSeeded()

    const [profile, foods] = await Promise.all([
      HealthProfileModel.findOne({ userId }),
      FoodModel.find().lean(),
    ])

    const userAllergies = profile?.allergies ?? []
    const appliedPreferences = parsed.dietaryFilter
      ? [parsed.dietaryFilter]
      : (profile?.dietaryPreferences ?? [])
    const healthGoals = profile?.healthGoals ?? []
    const cuisineFilter = parsed.cuisine && parsed.cuisine !== 'All' ? parsed.cuisine : null

    const filteredFoods = cuisineFilter
      ? foods.filter((f) => (f.cuisine ?? 'Indian') === cuisineFilter)
      : foods

    // Deterministic filtering & scoring (AI never overrides allergy exclusions)
    const ranked = rankAllergySafeFoods(
      filteredFoods.map((f) => ({
        foodId: f.foodId,
        name: f.name,
        category: f.category,
        cuisine: f.cuisine ?? 'Indian',
        dietaryTags: f.dietaryTags,
        allergens: f.allergens,
        calories: f.calories,
        proteinG: f.proteinG,
        carbsG: f.carbsG,
        fatG: f.fatG,
        fiberG: f.fiberG,
        sugarG: f.sugarG,
        sodiumMg: f.sodiumMg,
      })),
      userAllergies,
      appliedPreferences,
      healthGoals,
    )

    const aiExplanations =
      ranked.length > 0
        ? await explainNutritionWithAi({
            topic: 'food_recommendations',
            items: ranked.slice(0, 6).map((item) => ({
              name: item.name,
              score: item.score,
              reason: item.reason,
            })),
            goals: healthGoals,
          })
        : null

    const items = ranked.map((item) => ({
      foodId: item.foodId,
      name: item.name,
      category: item.category,
      dietaryTags: item.dietaryTags,
      calories: item.calories,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      fiberG: item.fiberG,
      sugarG: item.sugarG,
      sodiumMg: item.sodiumMg,
      score: item.score,
      reason: item.reason,
      aiExplanation: aiExplanations?.explanations?.[item.name] ?? null,
    }))

    const record = await RecommendationModel.create({
      userId,
      excludedAllergies: userAllergies,
      appliedPreferences,
      items,
    })

    res.status(200).json({
      success: true,
      data: {
        id: record.id,
        excludedAllergies: record.excludedAllergies,
        appliedPreferences: record.appliedPreferences,
        items: record.items,
        createdAt: record.createdAt.toISOString(),
      },
    })
  } catch (err) {
    next(err)
  }
}
