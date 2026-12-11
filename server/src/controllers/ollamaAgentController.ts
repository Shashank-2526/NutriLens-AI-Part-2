import type { NextFunction, Response } from 'express'
import mongoose from 'mongoose'
import {
  askOllamaAgentWithAi,
  getOllamaAgentStatusWithAi,
  getOllamaScanGradeWithAi,
  type NutriGradeLabelPayload,
} from '../integrations/aiServiceClient.js'
import { ChatSessionModel } from '../models/ChatSession.js'
import { HealthProfileModel } from '../models/HealthProfile.js'
import { LabelScanModel } from '../models/LabelScan.js'
import { LabMarkerModel } from '../models/LabMarker.js'
import { LabReportModel } from '../models/LabReport.js'
import type { AuthenticatedRequest } from '../types/auth.js'
import { AppError } from '../utils/AppError.js'
import {
  ollamaAgentChatSchema,
  ollamaScanGradeSchema,
} from '../validators/schemas.js'

function parseServingAmount(servingSize: string | null | undefined): number | null {
  if (!servingSize) return null
  const match = servingSize.match(/(\d+(?:\.\d+)?)\s*(?:g|ml)\b/i)
  if (!match) return null
  const num = Number(match[1])
  return Number.isFinite(num) && num > 0 ? num : null
}

function computeSugarPercent(
  totalSugarG: number | null | undefined,
  servingSize: string | null | undefined,
): number | null {
  if (totalSugarG === null || totalSugarG === undefined) return null
  const servingAmount = parseServingAmount(servingSize)
  if (servingAmount) {
    return Math.round((totalSugarG / servingAmount) * 100 * 10) / 10
  }
  return Math.round(totalSugarG * 10) / 10
}

function buildNutriGradeFromScan(scan: {
  extractedNutrition: {
    productName?: string | null
    servingSize?: string | null
    totalSugarG?: number | null
  }
  confirmedNutrition?: {
    productName?: string | null
    servingSize?: string | null
    totalSugarG?: number | null
  } | null
  scoreBreakdown?: {
    score: number
    grade: 'A' | 'B' | 'C' | 'D'
  } | null
}): NutriGradeLabelPayload {
  const n = scan.confirmedNutrition ?? scan.extractedNutrition
  const grade = scan.scoreBreakdown?.grade ?? 'B'
  const totalSugarG = n.totalSugarG ?? null
  return {
    grade,
    score: scan.scoreBreakdown?.score ?? null,
    sugarPercent: computeSugarPercent(totalSugarG, n.servingSize),
    totalSugarG,
    servingSize: n.servingSize ?? null,
    productName: n.productName ?? null,
  }
}

export async function getOllamaAgentStatus(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const status = await getOllamaAgentStatusWithAi()
    res.status(200).json({ success: true, data: status })
  } catch {
    res.status(200).json({
      success: true,
      data: {
        available: false,
        baseUrl: 'http://localhost:11434',
        model: 'gemma3:1b',
        installedModels: [],
        supportedLanguages: ['en', 'kn', 'hi'],
      },
    })
  }
}

export async function sendOllamaAgentMessage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = ollamaAgentChatSchema.parse(req.body)

    let session =
      parsed.sessionId && mongoose.isValidObjectId(parsed.sessionId)
        ? await ChatSessionModel.findOne({ _id: parsed.sessionId, userId })
        : null

    if (!session) {
      session = await ChatSessionModel.create({
        userId,
        title: `[Voice ${parsed.language.toUpperCase()}] ${parsed.message.slice(0, 50)}`,
        messages: [],
      })
    }

    const profile = await HealthProfileModel.findOne({ userId })
    const history = session.messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }))

    let attachedScanSummary: string | null = null
    let nutriGrade: NutriGradeLabelPayload | null = null
    if (parsed.scanId && mongoose.isValidObjectId(parsed.scanId)) {
      const scan = await LabelScanModel.findOne({ _id: parsed.scanId, userId })
      if (scan) {
        const n = scan.confirmedNutrition ?? scan.extractedNutrition
        attachedScanSummary = `${n.productName ?? 'Scanned Product'} (${n.servingSize ?? 'per serving'}): ${n.calories ?? 'N/A'} kcal, Protein ${n.proteinG ?? 'N/A'}g, Sugar ${n.totalSugarG ?? 'N/A'}g, Sodium ${n.sodiumMg ?? 'N/A'}mg${scan.scoreBreakdown ? `, Score ${scan.scoreBreakdown.score}/100 (Grade ${scan.scoreBreakdown.grade})` : ''}`
        nutriGrade = buildNutriGradeFromScan(scan)
      }
    }

    let attachedReportSummary: string | null = null
    if (parsed.reportId && mongoose.isValidObjectId(parsed.reportId)) {
      const report = await LabReportModel.findOne({ _id: parsed.reportId, userId })
      if (report) {
        const markers = await LabMarkerModel.find({ reportId: report._id }).limit(8)
        const markerText = markers
          .map((m) => `${m.markerName}: ${m.value ?? 'N/A'} ${m.unit ?? ''}`.trim())
          .join(', ')
        attachedReportSummary = `${report.fileName} (${markerText || 'no markers'})`
      }
    }

    let aiResult
    try {
      aiResult = await askOllamaAgentWithAi({
        message: parsed.message,
        language: parsed.language,
        userContext: {
          dietaryPreferences: profile?.dietaryPreferences ?? [],
          allergies: profile?.allergies ?? [],
          healthGoals: profile?.healthGoals ?? [],
          attachedScanSummary,
          attachedReportSummary,
        },
        history,
        nutriGrade,
      })
    } catch {
      throw new AppError(
        503,
        'OLLAMA_AGENT_UNAVAILABLE',
        'Local Ollama voice agent service is temporarily unavailable.',
      )
    }

    session.messages.push(
      { role: 'user', content: parsed.message, sources: [], createdAt: new Date() },
      {
        role: 'assistant',
        content: aiResult.answer,
        sources: aiResult.sources ?? [],
        createdAt: new Date(),
      },
    )
    await session.save()

    res.status(200).json({
      success: true,
      data: {
        sessionId: session.id,
        reply: aiResult.answer,
        language: aiResult.language,
        modelUsed: aiResult.modelUsed,
        responseTimeMs: aiResult.responseTimeMs,
        usedOllama: aiResult.usedOllama,
        nutriGrade: aiResult.nutriGrade ?? nutriGrade,
        sources: aiResult.sources ?? [],
        disclaimer:
          aiResult.disclaimer ??
          'General nutrition information only — not medical diagnosis or treatment.',
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getOllamaScanGrade(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id
    if (!userId) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.')

    const parsed = ollamaScanGradeSchema.parse(req.body)
    if (!mongoose.isValidObjectId(parsed.scanId)) {
      throw new AppError(400, 'INVALID_SCAN_ID', 'Invalid scan ID.')
    }

    const scan = await LabelScanModel.findOne({ _id: parsed.scanId, userId })
    if (!scan) {
      throw new AppError(404, 'SCAN_NOT_FOUND', 'Scan not found.')
    }

    const profile = await HealthProfileModel.findOne({ userId })
    const n = scan.confirmedNutrition ?? scan.extractedNutrition
    const attachedScanSummary = `${n.productName ?? 'Scanned Product'} (${n.servingSize ?? 'per serving'}): ${n.calories ?? 'N/A'} kcal, Protein ${n.proteinG ?? 'N/A'}g, Sugar ${n.totalSugarG ?? 'N/A'}g, Sodium ${n.sodiumMg ?? 'N/A'}mg${scan.scoreBreakdown ? `, Score ${scan.scoreBreakdown.score}/100 (Grade ${scan.scoreBreakdown.grade})` : ''}`
    const nutriGrade = buildNutriGradeFromScan(scan)

    let aiResult
    try {
      aiResult = await getOllamaScanGradeWithAi({
        language: parsed.language,
        userContext: {
          dietaryPreferences: profile?.dietaryPreferences ?? [],
          allergies: profile?.allergies ?? [],
          healthGoals: profile?.healthGoals ?? [],
          attachedScanSummary,
          attachedReportSummary: null,
        },
        nutriGrade,
      })
    } catch {
      throw new AppError(
        503,
        'OLLAMA_AGENT_UNAVAILABLE',
        'Local Ollama voice agent service is temporarily unavailable.',
      )
    }

    res.status(200).json({
      success: true,
      data: {
        reply: aiResult.answer,
        language: aiResult.language,
        modelUsed: aiResult.modelUsed,
        responseTimeMs: aiResult.responseTimeMs,
        usedOllama: aiResult.usedOllama,
        nutriGrade: aiResult.nutriGrade ?? nutriGrade,
        sources: aiResult.sources ?? [],
        disclaimer:
          aiResult.disclaimer ??
          'General nutrition information only — not medical diagnosis or treatment.',
      },
    })
  } catch (err) {
    next(err)
  }
}
