import type { NextFunction, Response } from 'express'
import mongoose from 'mongoose'
import { FoodModel, type CuisineRegion } from '../models/Food.js'
import { HealthProfileModel } from '../models/HealthProfile.js'
import {
  MealPlanModel,
  type GroceryListItem,
  type IMealPlan,
  type MealSlotKey,
  type PlannedMealItem,
} from '../models/MealPlan.js'
import { ensureFoodCatalogSeeded } from '../services/foodCatalogSeed.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import { rankAllergySafeFoods, type FoodCandidate } from '../utils/healthLogic.js'

const VALID_CUISINES = new Set<CuisineRegion>([
  'Indian',
  'Western',
  'European',
  'American',
])

const FOOD_INGREDIENTS_MAP: Record<string, string[]> = {
  'food-dosa-chutney': ['Dosa batter (rice & urad dal)', 'Fresh coconut', 'Roasted chana dal', 'Curry leaves & mustard seeds'],
  'food-idli-sambar': ['Idli rice', 'Urad dal', 'Toor dal', 'Sambar masala', 'Drumstick & carrots'],
  'food-ragi-dosa': ['Ragi (finger millet) flour', 'Rice flour', 'Fresh coconut', 'Green chilies'],
  'food-moong-chilla': ['Whole green moong dal', 'Ginger', 'Coriander', 'Mint leaves'],
  'food-palak-paneer': ['Fresh spinach', 'Paneer', 'Brown rice', 'Garlic & cumin'],
  'food-dal-chapati': ['Toor/Masoor dal', 'Whole wheat atta', 'Turmeric', 'Tomatoes & onion'],
  'food-millet-khichdi': ['Foxtail/Little millet', 'Yellow moong dal', 'Mixed vegetables', 'Cumin'],
  'food-curd-bowl': ['Fresh curd (yogurt)', 'Pumpkin & flax seeds', 'Roasted cumin'],
  'food-bhindi-chana': ['Okra (bhindi)', 'Boiled chickpeas (chana)', 'Onion', 'Coriander powder'],
  'food-seasonal-fruit-bowl': ['Papaya', 'Apple', 'Pomegranate', 'Guava'],
  'food-masala-dosa': ['Dosa batter', 'Boiled potatoes', 'Onion & turmeric', 'Fresh coconut chutney', 'Sambar'],
  'food-pongal-chutney': ['Raw rice', 'Split yellow moong dal', 'Black pepper & cumin', 'Curry leaves', 'Coconut chutney'],
  'food-upma-veg': ['Roasted rava (semolina)', 'Carrots & green peas', 'Mustard seeds & curry leaves', 'Coconut chutney'],
  'food-pesarattu': ['Whole green moong dal', 'Fresh ginger', 'Green chilies', 'Onion & cumin'],
  'food-appam-stew': ['Fermented rice & coconut batter', 'Mixed vegetables', 'Coconut milk', 'Whole spices'],
  'food-sambar-rice': ['Sona masoori rice', 'Toor dal', 'Sambar masala & tamarind', 'Okra (bhindi)', 'Curry leaves'],
  'food-curd-rice': ['Cooked rice', 'Fresh curd (yogurt)', 'Pomegranate arils', 'Mustard seeds & curry leaves'],
  'food-bisibele-bath': ['Millet / rice', 'Toor dal', 'Bisi bele bath spice mix', 'Mixed vegetables & tamarind'],
  'food-rajma-brown-rice': ['Red kidney beans (rajma)', 'Brown rice', 'Tomatoes & ginger-garlic', 'Cumin & garam masala'],
  'food-rasam-rice': ['Cooked rice', 'Tomatoes & tamarind', 'Black pepper & garlic', 'Spinach / amaranth greens'],
  'food-uttapam': ['Fermented dosa batter', 'Finely chopped onion & tomato', 'Capsicum & coriander', 'Coconut chutney'],
  'food-kootu-millet': ['Foxtail millet', 'Chana & moong dal', 'Bottle gourd / snake gourd', 'Grated coconut & cumin'],
  'food-roti-chana': ['Whole wheat atta', 'Chickpeas (kabuli chana)', 'Tomatoes & onion', 'Chana masala'],
  'food-sundal': ['Boiled chickpeas', 'Fresh grated coconut', 'Mustard seeds & curry leaves', 'Dry red chili'],
  'food-buttermilk-makhana': ['Fresh curd (chaas)', 'Roasted fox nuts (makhana)', 'Roasted cumin & mint'],
  'food-sprouts-chaat': ['Sprouted green moong', 'Pomegranate', 'Cucumber & tomato', 'Lemon & chaat masala'],
  'food-kanda-poha': ['Thick poha (flattened rice)', 'Onion & green peas', 'Peanuts & curry leaves', 'Turmeric & lemon'],
  'food-chole-rice': ['Chickpeas (kabuli chana)', 'Brown rice', 'Tomato-onion gravy', 'Chole masala'],
  'food-lemon-rice': ['Cooked sona masoori rice', 'Fresh lemon juice', 'Roasted peanuts & chana dal', 'Turmeric & curry leaves'],
  'food-veg-pulao': ['Basmati rice', 'Green peas & carrots', 'Whole spices', 'Cucumber & curd raita'],
  'food-puliyogare': ['Cooked rice', 'Tamarind pulp', 'Roasted peanuts & sesame', 'Urad dal papad'],
  'food-set-dosa': ['Fermented rice & poha batter', 'Mixed vegetables', 'Coconut & cashews', 'Fennel & coriander'],
  'food-bhakri-bharta': ['Jowar (sorghum) flour', 'Roasted eggplant (baingan)', 'Onion & tomatoes', 'Garlic & coriander'],
  'food-methi-thepla': ['Whole wheat atta', 'Fresh fenugreek (methi) leaves', 'Turmeric & cumin', 'Fresh curd'],
  'food-adai-avial': ['Toor, chana, urad & moong dal', 'Mixed South Indian vegetables', 'Grated coconut & curd', 'Curry leaves'],
  'food-pori-peanuts': ['Puffed rice (pori)', 'Roasted peanuts', 'Turmeric & chili powder', 'Curry leaves'],
  'food-dhokla': ['Besan (gram flour)', 'Mustard seeds & curry leaves', 'Green chili & coriander', 'Mint chutney'],
  'food-corn-chaat': ['Steamed sweet corn', 'Grated fresh coconut', 'Chaat masala & lemon', 'Fresh cilantro'],
  'food-ragi-malt': ['Ragi (finger millet) flour', 'Buttermilk / curd', 'Roasted almonds', 'Roasted cumin'],
  'food-kosambari': ['Soaked yellow moong dal', 'Diced cucumber & grated carrot', 'Fresh grated coconut', 'Mustard seeds & lemon'],
  'food-paneer-bowl': ['Paneer', 'Quinoa', 'Mixed greens', 'Lemon'],
  'food-lentil-quinoa': ['Brown lentils', 'Quinoa', 'Sweet potato & zucchini', 'Olive oil'],
  'food-greek-yogurt': ['Unsweetened Greek yogurt', 'Chia seeds', 'Mixed berries'],
  'food-oats-almonds': ['Rolled oats', 'Flaxseed', 'Cinnamon'],
  'food-grilled-salmon': ['Salmon fillet', 'Asparagus', 'Olive oil', 'Herbs'],
  'food-med-chickpea-bowl': ['Chickpeas', 'Olives & cucumber', 'Cherry tomatoes', 'Lemon-herb dressing'],
  'food-avocado-toast': ['Whole-grain sourdough bread', 'Ripe avocado', 'Pasture eggs', 'Microgreens'],
  'food-harvest-salad': ['Mixed greens', 'Farro / grains', 'Berries', 'Balsamic vinaigrette'],
}

function toPlannedMeal(food: FoodCandidate): PlannedMealItem {
  return {
    foodId: food.foodId,
    name: food.name,
    category: food.category,
    calories: food.calories,
    proteinG: food.proteinG,
    carbsG: food.carbsG,
    fatG: food.fatG,
    allergens: food.allergens,
    ingredients: FOOD_INGREDIENTS_MAP[food.foodId] ?? [food.name],
  }
}

function buildGroceryList(meals: Record<MealSlotKey, PlannedMealItem>): GroceryListItem[] {
  const seen = new Set<string>()
  const list: GroceryListItem[] = []
  for (const slot of ['breakfast', 'lunch', 'dinner', 'snacks'] as MealSlotKey[]) {
    for (const ing of meals[slot].ingredients) {
      const key = ing.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        list.push({ item: ing, checked: false })
      }
    }
  }
  return list
}

function toMealPlanDto(plan: IMealPlan) {
  return {
    id: plan.id,
    title: plan.title,
    dateKey: plan.dateKey ?? plan.createdAt.toISOString().slice(0, 10),
    cuisine: plan.cuisine ?? 'Indian',
    meals: plan.meals,
    groceryList: plan.groceryList,
    totalCalories: plan.totalCalories,
    createdAt: plan.createdAt.toISOString(),
  }
}

function pickForSlot(
  candidates: FoodCandidate[],
  preferredCategories: string[],
  excludeIds: Set<string>,
): FoodCandidate {
  const inCat = candidates.filter(
    (c) =>
      preferredCategories.some((cat) =>
        c.category.toLowerCase().includes(cat.toLowerCase()),
      ) && !excludeIds.has(c.foodId),
  )
  if (inCat.length > 0) return inCat[0]
  const anyAvailable = candidates.filter((c) => !excludeIds.has(c.foodId))
  return anyAvailable[0] ?? candidates[0]
}

export async function generateMealPlan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const rawCuisine = String(req.body?.cuisine ?? 'Indian') as CuisineRegion
    const cuisine: CuisineRegion = VALID_CUISINES.has(rawCuisine) ? rawCuisine : 'Indian'
    const rawDateKey = String(req.body?.dateKey ?? '').trim()
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDateKey)
      ? rawDateKey
      : new Date().toISOString().slice(0, 10)

    await ensureFoodCatalogSeeded()
    const [profile, foods] = await Promise.all([
      HealthProfileModel.findOne({ userId }),
      FoodModel.find().lean(),
    ])

    const allCandidates: FoodCandidate[] = foods.map((f) => ({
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
    }))

    const allSafeRanked = rankAllergySafeFoods(
      allCandidates,
      profile?.allergies ?? [],
      profile?.dietaryPreferences ?? [],
      profile?.healthGoals ?? [],
    )
    if (allSafeRanked.length === 0) {
      throw new AppError(
        400,
        'NO_SAFE_FOODS',
        'No allergy-safe meals matched your current profile restrictions.',
      )
    }

    const cuisineCandidates = allCandidates.filter((c) => c.cuisine === cuisine)
    const cuisineSafeRanked = rankAllergySafeFoods(
      cuisineCandidates,
      profile?.allergies ?? [],
      profile?.dietaryPreferences ?? [],
      profile?.healthGoals ?? [],
    )

    const safeMap = new Map(allCandidates.map((c) => [c.foodId, c]))
    const primaryPool = (cuisineSafeRanked.length > 0 ? cuisineSafeRanked : allSafeRanked)
      .map((r) => safeMap.get(r.foodId))
      .filter((c): c is FoodCandidate => Boolean(c))
    const fallbackPool = allSafeRanked
      .map((r) => safeMap.get(r.foodId))
      .filter((c): c is FoodCandidate => Boolean(c))
    const orderedSafe = primaryPool.length >= 4 ? primaryPool : [...primaryPool, ...fallbackPool]

    const used = new Set<string>()
    const b = pickForSlot(orderedSafe, ['Breakfast'], used)
    used.add(b.foodId)
    const l = pickForSlot(orderedSafe, ['Lunch', 'High-Protein', 'Bowl'], used)
    used.add(l.foodId)
    const d = pickForSlot(orderedSafe, ['Dinner', 'High-Protein'], used)
    used.add(d.foodId)
    const s = pickForSlot(orderedSafe, ['Snack'], used)

    const meals: Record<MealSlotKey, PlannedMealItem> = {
      breakfast: toPlannedMeal(b),
      lunch: toPlannedMeal(l),
      dinner: toPlannedMeal(d),
      snacks: toPlannedMeal(s),
    }

    const totalCalories =
      meals.breakfast.calories +
      meals.lunch.calories +
      meals.dinner.calories +
      meals.snacks.calories

    const formattedDate = new Date(`${dateKey}T00:00:00`).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    })

    const plan = await MealPlanModel.create({
      userId,
      title: `${cuisine} Plan · ${formattedDate}`,
      dateKey,
      cuisine,
      meals,
      groceryList: buildGroceryList(meals),
      totalCalories,
    })

    res.status(201).json({
      success: true,
      data: { plan: toMealPlanDto(plan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function listMealPlans(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const plans = await MealPlanModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(20)

    res.status(200).json({
      success: true,
      data: { plans: plans.map(toMealPlanDto) },
    })
  } catch (err) {
    next(err)
  }
}

export async function swapMealSlot(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    const slot = String(req.body?.slot ?? '') as MealSlotKey
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid meal plan ID.')
    }
    if (!['breakfast', 'lunch', 'dinner', 'snacks'].includes(slot)) {
      throw new AppError(400, 'INVALID_SLOT', 'Meal slot must be breakfast, lunch, dinner, or snacks.')
    }

    const [plan, profile, foods] = await Promise.all([
      MealPlanModel.findOne({ _id: id, userId }),
      HealthProfileModel.findOne({ userId }),
      FoodModel.find().lean(),
    ])
    if (!plan) throw new AppError(404, 'NOT_FOUND', 'Meal plan not found.')

    const candidates: FoodCandidate[] = foods.map((f) => ({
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
    }))
    const safeRanked = rankAllergySafeFoods(
      candidates,
      profile?.allergies ?? [],
      profile?.dietaryPreferences ?? [],
      profile?.healthGoals ?? [],
    )
    const safeMap = new Map(candidates.map((c) => [c.foodId, c]))
    const currentId = plan.meals[slot].foodId
    const alternatives = safeRanked
      .map((r) => safeMap.get(r.foodId))
      .filter((c): c is FoodCandidate => Boolean(c) && c!.foodId !== currentId)

    if (alternatives.length === 0) {
      throw new AppError(400, 'NO_ALTERNATIVE', 'No alternative allergy-safe meal found.')
    }

    const planCuisine = plan.cuisine ?? 'Indian'
    const cuisineAlts = alternatives.filter((a) => a.cuisine === planCuisine)
    const basePool = cuisineAlts.length > 0 ? cuisineAlts : alternatives

    const slotCategory =
      slot === 'breakfast'
        ? 'Breakfast'
        : slot === 'lunch'
          ? 'Lunch'
          : slot === 'dinner'
            ? 'Dinner'
            : 'Snack'
    const preferred = basePool.filter((a) =>
      a.category.toLowerCase().includes(slotCategory.toLowerCase()),
    )
    const pool = preferred.length > 0 ? preferred : basePool
    const nextMeal = pool[Math.floor(Math.random() * pool.length)]

    plan.meals[slot] = toPlannedMeal(nextMeal)
    plan.groceryList = buildGroceryList(plan.meals)
    plan.totalCalories =
      plan.meals.breakfast.calories +
      plan.meals.lunch.calories +
      plan.meals.dinner.calories +
      plan.meals.snacks.calories
    plan.markModified('meals')
    await plan.save()

    res.status(200).json({
      success: true,
      data: { plan: toMealPlanDto(plan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function editMealSlot(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    const slot = String(req.body?.slot ?? '') as MealSlotKey
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid meal plan ID.')
    }
    if (!['breakfast', 'lunch', 'dinner', 'snacks'].includes(slot)) {
      throw new AppError(400, 'INVALID_SLOT', 'Invalid meal slot.')
    }

    const plan = await MealPlanModel.findOne({ _id: id, userId })
    if (!plan) throw new AppError(404, 'NOT_FOUND', 'Meal plan not found.')

    const name = String(req.body?.name ?? '').trim()
    const calories = Number(req.body?.calories)
    const ingredientsRaw = req.body?.ingredients

    if (name) plan.meals[slot].name = name
    if (!Number.isNaN(calories) && calories >= 0 && calories <= 5000) {
      plan.meals[slot].calories = Math.round(calories)
    }
    if (Array.isArray(ingredientsRaw)) {
      plan.meals[slot].ingredients = ingredientsRaw
        .map((x) => String(x).trim())
        .filter(Boolean)
        .slice(0, 15)
    }

    plan.groceryList = buildGroceryList(plan.meals)
    plan.totalCalories =
      plan.meals.breakfast.calories +
      plan.meals.lunch.calories +
      plan.meals.dinner.calories +
      plan.meals.snacks.calories
    plan.markModified('meals')
    await plan.save()

    res.status(200).json({
      success: true,
      data: { plan: toMealPlanDto(plan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function toggleGroceryItem(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    const itemIndex = Number(req.body?.index)
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid meal plan ID.')
    }

    const plan = await MealPlanModel.findOne({ _id: id, userId })
    if (!plan) throw new AppError(404, 'NOT_FOUND', 'Meal plan not found.')
    if (
      Number.isNaN(itemIndex) ||
      itemIndex < 0 ||
      itemIndex >= plan.groceryList.length
    ) {
      throw new AppError(400, 'INVALID_INDEX', 'Invalid grocery item index.')
    }

    plan.groceryList[itemIndex].checked = !plan.groceryList[itemIndex].checked
    plan.markModified('groceryList')
    await plan.save()

    res.status(200).json({
      success: true,
      data: { plan: toMealPlanDto(plan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function updateMealPlan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid meal plan ID.')
    }

    const plan = await MealPlanModel.findOne({ _id: id, userId })
    if (!plan) throw new AppError(404, 'NOT_FOUND', 'Meal plan not found.')

    const title = String(req.body?.title ?? '').trim()
    const dateKey = String(req.body?.dateKey ?? '').trim()
    if (title) plan.title = title.slice(0, 120)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) plan.dateKey = dateKey
    await plan.save()

    res.status(200).json({
      success: true,
      data: { plan: toMealPlanDto(plan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function deleteMealPlan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid meal plan ID.')
    }

    const deleted = await MealPlanModel.findOneAndDelete({ _id: id, userId })
    if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Meal plan not found.')

    res.status(200).json({
      success: true,
      data: { deletedId: id },
    })
  } catch (err) {
    next(err)
  }
}
