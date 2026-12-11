import mongoose, { Schema, type Document, type Types } from 'mongoose'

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

export interface IMealPlan extends Document {
  userId: Types.ObjectId
  title: string
  dateKey: string
  cuisine: 'Indian' | 'Western' | 'European' | 'American'
  meals: Record<MealSlotKey, PlannedMealItem>
  groceryList: GroceryListItem[]
  totalCalories: number
  createdAt: Date
  updatedAt: Date
}

const plannedMealSchema = new Schema<PlannedMealItem>(
  {
    foodId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    calories: { type: Number, required: true },
    proteinG: { type: Number, required: true },
    carbsG: { type: Number, required: true },
    fatG: { type: Number, required: true },
    allergens: { type: [String], default: [] },
    ingredients: { type: [String], default: [] },
  },
  { _id: false },
)

const mealPlanSchema = new Schema<IMealPlan>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    dateKey: { type: String, default: () => new Date().toISOString().slice(0, 10), index: true },
    cuisine: {
      type: String,
      enum: ['Indian', 'Western', 'European', 'American'],
      default: 'Indian',
    },
    meals: {
      breakfast: { type: plannedMealSchema, required: true },
      lunch: { type: plannedMealSchema, required: true },
      dinner: { type: plannedMealSchema, required: true },
      snacks: { type: plannedMealSchema, required: true },
    },
    groceryList: {
      type: [
        {
          item: { type: String, required: true },
          checked: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    totalCalories: { type: Number, required: true },
  },
  { timestamps: true },
)

mealPlanSchema.index({ userId: 1, createdAt: -1 })

export const MealPlanModel = mongoose.model<IMealPlan>('MealPlan', mealPlanSchema)
