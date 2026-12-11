import mongoose, { Schema, type Document, type Types } from 'mongoose'

export interface IAIResponseFeedback extends Document {
  userId: Types.ObjectId
  sessionId?: Types.ObjectId | null
  messageIndex?: number | null
  query: string
  helpful: boolean
  comment?: string
  createdAt: Date
  updatedAt: Date
}

const aiResponseFeedbackSchema = new Schema<IAIResponseFeedback>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'ChatSession', default: null },
    messageIndex: { type: Number, default: null },
    query: { type: String, required: true },
    helpful: { type: Boolean, required: true },
    comment: { type: String, default: '' },
  },
  { timestamps: true },
)

aiResponseFeedbackSchema.index({ userId: 1, createdAt: -1 })

export const AIResponseFeedbackModel = mongoose.model<IAIResponseFeedback>(
  'AIResponseFeedback',
  aiResponseFeedbackSchema,
)
