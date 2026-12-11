import mongoose, { Schema, type Document, type Types } from 'mongoose'

export interface IExtractionCorrection extends Document {
  userId: Types.ObjectId
  scanId: Types.ObjectId
  field: string
  extractedValue: string | number | null
  correctedValue: string | number | null
  status: 'corrected' | 'unreadable'
  createdAt: Date
  updatedAt: Date
}

const extractionCorrectionSchema = new Schema<IExtractionCorrection>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    scanId: { type: Schema.Types.ObjectId, ref: 'LabelScan', required: true, index: true },
    field: { type: String, required: true },
    extractedValue: { type: Schema.Types.Mixed, default: null },
    correctedValue: { type: Schema.Types.Mixed, default: null },
    status: { type: String, enum: ['corrected', 'unreadable'], required: true },
  },
  { timestamps: true },
)

extractionCorrectionSchema.index({ userId: 1, createdAt: -1 })

export const ExtractionCorrectionModel = mongoose.model<IExtractionCorrection>(
  'ExtractionCorrection',
  extractionCorrectionSchema,
)
