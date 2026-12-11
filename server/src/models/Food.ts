import mongoose, { Schema, type Document } from 'mongoose'

export type CuisineRegion = 'Indian' | 'Western' | 'European' | 'American'

export interface IFood extends Document {
  foodId: string
  name: string
  category: string
  cuisine: CuisineRegion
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

const foodSchema = new Schema<IFood>(
  {
    foodId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    cuisine: {
      type: String,
      enum: ['Indian', 'Western', 'European', 'American'],
      default: 'Indian',
    },
    dietaryTags: { type: [String], default: [] },
    allergens: { type: [String], default: [] },
    calories: { type: Number, required: true },
    proteinG: { type: Number, required: true },
    carbsG: { type: Number, required: true },
    fatG: { type: Number, required: true },
    fiberG: { type: Number, required: true },
    sugarG: { type: Number, required: true },
    sodiumMg: { type: Number, required: true },
  },
  { timestamps: true },
)

export const FoodModel = mongoose.model<IFood>('Food', foodSchema)
