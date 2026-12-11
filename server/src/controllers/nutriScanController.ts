import type { NextFunction, Response } from 'express'
import mongoose from 'mongoose'
import {
  extractFoodLabelMultiWithAi,
  extractFoodLabelWithAi,
  type AiFoodLabelResponse,
} from '../integrations/aiServiceClient.js'
import { enrichMissingMicronutrientsOnly } from '../integrations/nutritionEnrichmentClient.js'
import {
  lookupBarcodeProduct,
  type MicronutrientFields,
} from '../integrations/openFoodFactsClient.js'
import { ExtractionCorrectionModel } from '../models/ExtractionCorrection.js'
import { HealthProfileModel } from '../models/HealthProfile.js'
import { LabelScanModel, type ILabelScan } from '../models/LabelScan.js'
import { ProductModel } from '../models/Product.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import {
  analyzeIngredientsAndSuitability,
  calculateNutritionScore,
  computeTrustScore,
} from '../utils/healthLogic.js'
import {
  barcodeLookupSchema,
  compareScansSchema,
  confirmScanSchema,
} from '../validators/schemas.js'

function toScanDto(scan: ILabelScan) {
  return {
    id: scan.id,
    source: scan.source ?? 'ocr',
    barcode: scan.barcode ?? null,
    status: scan.status,
    extractedNutrition: scan.extractedNutrition,
    confirmedNutrition: scan.confirmedNutrition,
    micronutrients: scan.micronutrients ?? null,
    ingredients: scan.ingredients,
    allergens: scan.allergens,
    scoreBreakdown: scan.scoreBreakdown,
    confidence: scan.confidence,
    fieldConfidence: scan.fieldConfidence ?? {},
    fieldStatus: scan.fieldStatus ?? {},
    rawOcrText: scan.rawOcrText ?? null,
    imageQuality: scan.imageQuality ?? [],
    imageCount: scan.imageCount ?? 1,
    unreadableFields: scan.unreadableFields ?? [],
    userCorrectedFields: scan.userCorrectedFields ?? [],
    trustScore: scan.trustScore ?? null,
    ingredientIntelligence: scan.ingredientIntelligence ?? null,
    warnings: scan.warnings,
    createdAt: scan.createdAt.toISOString(),
  }
}

async function createScanFromAiResponse(
  userId: string,
  extracted: AiFoodLabelResponse,
  imageCount: number,
): Promise<ILabelScan> {
  let micronutrients: MicronutrientFields | null = null
  let extraWarnings: string[] = []
  if (extracted.extractedNutrition.productName) {
    const enriched = await enrichMissingMicronutrientsOnly({
      barcode: '',
      extractedNutrition: extracted.extractedNutrition,
      micronutrients: {
        vitaminA_ug: null,
        vitaminC_mg: null,
        vitaminD_ug: null,
        calcium_mg: null,
        iron_mg: null,
        potassium_mg: null,
      },
      ingredients: extracted.ingredients ?? [],
      allergens: extracted.allergens ?? [],
      warnings: [],
    })
    if (Object.values(enriched.micronutrients).some((v) => v !== null)) {
      micronutrients = enriched.micronutrients
      extraWarnings = enriched.warnings
    }
  }

  const trustScore = computeTrustScore({
    nutrition: extracted.extractedNutrition,
    confidence: extracted.confidence ?? null,
    fieldStatus: extracted.fieldStatus ?? {},
    userCorrectedFields: [],
    unreadableFields: [],
    verificationStatus: 'draft',
  })

  return LabelScanModel.create({
    userId,
    source: 'ocr',
    barcode: null,
    status: 'draft',
    extractedNutrition: extracted.extractedNutrition,
    confirmedNutrition: null,
    micronutrients,
    ingredients: extracted.ingredients ?? [],
    allergens: extracted.allergens ?? [],
    scoreBreakdown: null,
    confidence: extracted.confidence ?? null,
    fieldConfidence: extracted.fieldConfidence ?? {},
    fieldStatus: extracted.fieldStatus ?? {},
    rawOcrText: extracted.rawOcrText ?? null,
    imageQuality: extracted.imageQuality ?? [],
    imageCount,
    unreadableFields: [],
    userCorrectedFields: [],
    trustScore,
    warnings: [...(extracted.warnings ?? []), ...extraWarnings],
  })
}

export async function uploadScan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Food-label image file is required.')
    }

    let extracted: AiFoodLabelResponse
    try {
      extracted = await extractFoodLabelWithAi(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
      )
    } catch {
      throw new AppError(
        503,
        'AI_SERVICE_UNAVAILABLE',
        'Food-label OCR service is temporarily unavailable. Please verify AI service status and try again.',
      )
    }

    const scan = await createScanFromAiResponse(userId, extracted, 1)

    res.status(201).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function uploadMultiScan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const files = (req.files as Express.Multer.File[] | undefined) ?? []
    if (files.length === 0) {
      throw new AppError(
        400,
        'MISSING_FILE',
        'At least one food-label image is required (up to 5).',
      )
    }

    let extracted: AiFoodLabelResponse
    try {
      extracted = await extractFoodLabelMultiWithAi(files)
    } catch {
      throw new AppError(
        503,
        'AI_SERVICE_UNAVAILABLE',
        'Food-label OCR service is temporarily unavailable. Please verify AI service status and try again.',
      )
    }

    const scan = await createScanFromAiResponse(userId, extracted, files.length)

    res.status(201).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function lookupBarcode(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = barcodeLookupSchema.parse(req.body)
    const mapped = await lookupBarcodeProduct(parsed.barcode)

    const scan = await LabelScanModel.create({
      userId,
      source: 'barcode',
      barcode: mapped.barcode,
      status: 'draft',
      extractedNutrition: mapped.extractedNutrition,
      confirmedNutrition: null,
      micronutrients: mapped.micronutrients,
      ingredients: mapped.ingredients,
      allergens: mapped.allergens,
      scoreBreakdown: null,
      confidence: 1.0,
      warnings: mapped.warnings,
    })

    res.status(201).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function getScan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid scan identifier.')
    }

    const scan = await LabelScanModel.findOne({ _id: id, userId })
    if (!scan) {
      throw new AppError(404, 'NOT_FOUND', 'Food scan not found.')
    }

    res.status(200).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function deleteScan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid scan identifier.')
    }

    const scan = await LabelScanModel.findOneAndDelete({ _id: id, userId })
    if (!scan) {
      throw new AppError(404, 'NOT_FOUND', 'Food scan not found.')
    }
    await ProductModel.deleteMany({ scanId: scan._id, userId })

    res.status(200).json({
      success: true,
      data: { deletedId: id },
    })
  } catch (err) {
    next(err)
  }
}

export async function confirmScan(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid scan identifier.')
    }

    const parsed = confirmScanSchema.parse(req.body)
    const scan = await LabelScanModel.findOne({ _id: id, userId })
    if (!scan) {
      throw new AppError(404, 'NOT_FOUND', 'Food scan not found.')
    }

    const breakdown = calculateNutritionScore(parsed.confirmedNutrition)

    let nextMicronutrients = parsed.micronutrients ?? scan.micronutrients ?? null
    const hasPopulatedMicro =
      nextMicronutrients !== null &&
      [
        nextMicronutrients.vitaminA_ug,
        nextMicronutrients.vitaminC_mg,
        nextMicronutrients.vitaminD_ug,
        nextMicronutrients.calcium_mg,
        nextMicronutrients.iron_mg,
        nextMicronutrients.potassium_mg,
      ].some((v) => v !== null && v !== undefined)

    if (!hasPopulatedMicro && parsed.confirmedNutrition.productName) {
      const enriched = await enrichMissingMicronutrientsOnly({
        barcode: scan.barcode ?? '',
        extractedNutrition: parsed.confirmedNutrition,
        micronutrients: {
          vitaminA_ug: null,
          vitaminC_mg: null,
          vitaminD_ug: null,
          calcium_mg: null,
          iron_mg: null,
          potassium_mg: null,
        },
        ingredients: scan.ingredients,
        allergens: scan.allergens,
        warnings: [],
      })
      if (Object.values(enriched.micronutrients).some((v) => v !== null)) {
        nextMicronutrients = enriched.micronutrients
      }
    }

    const unreadableFields = parsed.unreadableFields ?? []
    const unreadableSet = new Set(unreadableFields)
    const nextFieldStatus: Record<
      string,
      'high' | 'low' | 'missing' | 'corrected' | 'unreadable'
    > = { ...(scan.fieldStatus ?? {}) }
    const userCorrectedFields: string[] = []

    const extractedObj = scan.extractedNutrition as unknown as Record<
      string,
      unknown
    >
    const confirmedObj = parsed.confirmedNutrition as unknown as Record<
      string,
      unknown
    >
    for (const [key, val] of Object.entries(confirmedObj)) {
      if (unreadableSet.has(key)) {
        nextFieldStatus[key] = 'unreadable'
        continue
      }
      if (extractedObj[key] !== val) {
        userCorrectedFields.push(key)
        nextFieldStatus[key] = 'corrected'
      } else if (val === null || val === undefined || val === '') {
        nextFieldStatus[key] = 'missing'
      } else if (!nextFieldStatus[key] || nextFieldStatus[key] === 'missing') {
        nextFieldStatus[key] = 'high'
      }
    }

    const trustScore = computeTrustScore({
      nutrition: parsed.confirmedNutrition,
      confidence: scan.confidence ?? null,
      fieldStatus: nextFieldStatus,
      userCorrectedFields,
      unreadableFields,
      verificationStatus: 'confirmed',
    })

    const profile = await HealthProfileModel.findOne({ userId })
    const ingredientIntelligence = analyzeIngredientsAndSuitability({
      ingredients: scan.ingredients ?? [],
      allergens: scan.allergens ?? [],
      userAllergies: profile?.allergies ?? [],
      dietaryPreferences: profile?.dietaryPreferences ?? [],
    })

    scan.status = 'confirmed'
    scan.confirmedNutrition = parsed.confirmedNutrition
    if (nextMicronutrients) {
      scan.micronutrients = nextMicronutrients
    }
    scan.scoreBreakdown = breakdown
    scan.fieldStatus = nextFieldStatus
    scan.unreadableFields = unreadableFields
    scan.userCorrectedFields = userCorrectedFields
    scan.trustScore = trustScore
    scan.ingredientIntelligence = ingredientIntelligence
    await scan.save()

    const correctionDocs: Array<{
      userId: string
      scanId: unknown
      field: string
      extractedValue: unknown
      correctedValue: unknown
      status: 'corrected' | 'unreadable'
    }> = []
    for (const field of userCorrectedFields) {
      correctionDocs.push({
        userId,
        scanId: scan._id,
        field,
        extractedValue: extractedObj[field] ?? null,
        correctedValue: confirmedObj[field] ?? null,
        status: 'corrected',
      })
    }
    for (const field of unreadableFields) {
      correctionDocs.push({
        userId,
        scanId: scan._id,
        field,
        extractedValue: extractedObj[field] ?? null,
        correctedValue: null,
        status: 'unreadable',
      })
    }
    if (correctionDocs.length > 0) {
      await ExtractionCorrectionModel.insertMany(correctionDocs)
    }

    await ProductModel.findOneAndUpdate(
      { scanId: scan._id, userId },
      {
        $set: {
          name: parsed.confirmedNutrition.productName ?? 'Unnamed Product',
          servingSize: parsed.confirmedNutrition.servingSize,
          score: breakdown.score,
          grade: breakdown.grade,
        },
      },
      { upsert: true },
    )

    res.status(200).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function replaceScanImage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    const { id } = req.params
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid scan identifier.')
    }
    if (!req.file) {
      throw new AppError(400, 'MISSING_FILE', 'Replacement image file is required.')
    }

    const scan = await LabelScanModel.findOne({ _id: id, userId })
    if (!scan) {
      throw new AppError(404, 'NOT_FOUND', 'Food scan not found.')
    }

    let extracted: AiFoodLabelResponse
    try {
      extracted = await extractFoodLabelWithAi(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype,
      )
    } catch {
      throw new AppError(
        503,
        'AI_SERVICE_UNAVAILABLE',
        'Food-label OCR service is temporarily unavailable.',
      )
    }

    scan.source = 'ocr'
    scan.status = 'draft'
    scan.extractedNutrition = extracted.extractedNutrition
    scan.confirmedNutrition = null
    scan.scoreBreakdown = null
    scan.ingredients = extracted.ingredients ?? []
    scan.allergens = extracted.allergens ?? []
    scan.confidence = extracted.confidence ?? null
    scan.fieldConfidence = extracted.fieldConfidence ?? {}
    scan.fieldStatus = extracted.fieldStatus ?? {}
    scan.rawOcrText = extracted.rawOcrText ?? null
    scan.imageQuality = extracted.imageQuality ?? []
    scan.unreadableFields = []
    scan.userCorrectedFields = []
    scan.warnings = extracted.warnings ?? []
    scan.trustScore = computeTrustScore({
      nutrition: extracted.extractedNutrition,
      confidence: extracted.confidence ?? null,
      fieldStatus: extracted.fieldStatus ?? {},
      userCorrectedFields: [],
      unreadableFields: [],
      verificationStatus: 'draft',
    })
    await scan.save()

    res.status(200).json({
      success: true,
      data: { scan: toScanDto(scan) },
    })
  } catch (err) {
    next(err)
  }
}

export async function compareScans(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = compareScansSchema.parse(req.body)
    const validIds = parsed.scanIds.filter((id) => mongoose.isValidObjectId(id))
    if (validIds.length < 2) {
      throw new AppError(400, 'INVALID_IDS', 'Provide at least two valid scan IDs.')
    }

    const scans = await LabelScanModel.find({
      _id: { $in: validIds },
      userId,
      status: 'confirmed',
    })

    if (scans.length < 2) {
      throw new AppError(
        404,
        'SCANS_NOT_FOUND',
        'At least two confirmed scans belonging to your account are required.',
      )
    }

    const sorted = [...scans].sort(
      (a, b) =>
        (b.scoreBreakdown?.score ?? 0) - (a.scoreBreakdown?.score ?? 0),
    )
    const winner = sorted[0]
    const winnerName =
      winner.confirmedNutrition?.productName ??
      winner.extractedNutrition.productName ??
      'Top product'

    res.status(200).json({
      success: true,
      data: {
        scans: scans.map(toScanDto),
        winnerScanId: winner.id,
        summary: `${winnerName} scored highest (${winner.scoreBreakdown?.score ?? 0}/100) based on sugar, sodium, saturated fat, and protein balance.`,
      },
    })
  } catch (err) {
    next(err)
  }
}
