import mongoose, { Schema, type Document, type Types } from 'mongoose'

export interface IRecommendationFeedback extends Document {
  userId: Types.ObjectId
  foodId: string
  foodName: string
  helpful: boolean
  comment?: string
  createdAt: Date
  updatedAt: Date
}

const recommendationFeedbackSchema = new Schema<IRecommendationFeedback>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    foodId: { type: String, required: true },
    foodName: { type: String, required: true },
    helpful: { type: Boolean, required: true },
    comment: { type: String, default: '' },
  },
  { timestamps: true },
)

recommendationFeedbackSchema.index({ userId: 1, foodId: 1 }, { unique: true })

export const RecommendationFeedbackModel = mongoose.model<IRecommendationFeedback>(
  'RecommendationFeedback',
  recommendationFeedbackSchema,
)
