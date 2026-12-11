import type { NextFunction, Response } from 'express'
import mongoose from 'mongoose'
import { AIResponseFeedbackModel } from '../models/AIResponseFeedback.js'
import { ExtractionCorrectionModel } from '../models/ExtractionCorrection.js'
import { RecommendationFeedbackModel } from '../models/RecommendationFeedback.js'
import { ScanFeedbackModel } from '../models/ScanFeedback.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import {
  aiFeedbackSchema,
  recommendationFeedbackSchema,
  scanFeedbackSchema,
} from '../validators/schemas.js'

export async function submitScanFeedback(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = scanFeedbackSchema.parse(req.body)
    if (!mongoose.isValidObjectId(parsed.scanId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid scan identifier.')
    }

    const record = await ScanFeedbackModel.findOneAndUpdate(
      { userId, scanId: parsed.scanId },
      {
        $set: {
          helpful: parsed.helpful,
          reason: parsed.reason ?? '',
          comment: parsed.comment ?? '',
        },
      },
      { upsert: true, new: true },
    )

    res.status(200).json({
      success: true,
      data: {
        feedback: {
          id: record.id,
          scanId: String(record.scanId),
          helpful: record.helpful,
          reason: record.reason,
          comment: record.comment,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function submitAiResponseFeedback(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = aiFeedbackSchema.parse(req.body)
    const record = await AIResponseFeedbackModel.create({
      userId,
      sessionId:
        parsed.sessionId && mongoose.isValidObjectId(parsed.sessionId)
          ? parsed.sessionId
          : null,
      messageIndex: parsed.messageIndex ?? null,
      query: parsed.query,
      helpful: parsed.helpful,
      comment: parsed.comment ?? '',
    })

    res.status(201).json({
      success: true,
      data: {
        feedback: {
          id: record.id,
          helpful: record.helpful,
          query: record.query,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function submitRecommendationFeedback(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = recommendationFeedbackSchema.parse(req.body)
    const record = await RecommendationFeedbackModel.findOneAndUpdate(
      { userId, foodId: parsed.foodId },
      {
        $set: {
          foodName: parsed.foodName,
          helpful: parsed.helpful,
          comment: parsed.comment ?? '',
        },
      },
      { upsert: true, new: true },
    )

    res.status(200).json({
      success: true,
      data: {
        feedback: {
          id: record.id,
          foodId: record.foodId,
          foodName: record.foodName,
          helpful: record.helpful,
        },
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getFeedbackSummary(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const [scanCount, correctionCount, aiCount, recCount, recentCorrections] =
      await Promise.all([
        ScanFeedbackModel.countDocuments({ userId }),
        ExtractionCorrectionModel.countDocuments({ userId }),
        AIResponseFeedbackModel.countDocuments({ userId }),
        RecommendationFeedbackModel.countDocuments({ userId }),
        ExtractionCorrectionModel.find({ userId })
          .sort({ createdAt: -1 })
          .limit(5),
      ])

    res.status(200).json({
      success: true,
      data: {
        counts: {
          scanFeedback: scanCount,
          extractionCorrections: correctionCount,
          aiFeedback: aiCount,
          recommendationFeedback: recCount,
        },
        recentCorrections: recentCorrections.map((c) => ({
          id: c.id,
          scanId: String(c.scanId),
          field: c.field,
          extractedValue: c.extractedValue,
          correctedValue: c.correctedValue,
          status: c.status,
          createdAt: c.createdAt.toISOString(),
        })),
      },
    })
  } catch (err) {
    next(err)
  }
}
