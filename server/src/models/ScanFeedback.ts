import mongoose, { Schema, type Document, type Types } from 'mongoose'

export interface IScanFeedback extends Document {
  userId: Types.ObjectId
  scanId: Types.ObjectId
  helpful: boolean
  reason?: string
  comment?: string
  createdAt: Date
  updatedAt: Date
}

const scanFeedbackSchema = new Schema<IScanFeedback>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    scanId: { type: Schema.Types.ObjectId, ref: 'LabelScan', required: true, index: true },
    helpful: { type: Boolean, required: true },
    reason: { type: String, default: '' },
    comment: { type: String, default: '' },
  },
  { timestamps: true },
)

scanFeedbackSchema.index({ userId: 1, scanId: 1 }, { unique: true })

export const ScanFeedbackModel = mongoose.model<IScanFeedback>(
  'ScanFeedback',
  scanFeedbackSchema,
)
