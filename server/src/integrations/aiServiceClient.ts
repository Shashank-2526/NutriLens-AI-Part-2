import axios from 'axios'
import FormData from 'form-data'
import { env } from '../config/env.js'
import type { NutritionFieldSet } from '../utils/healthLogic.js'

const aiHttp = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: env.aiServiceTimeoutMs,
})

export interface ImageQualityResult {
  filename: string
  isAcceptable: boolean
  width: number
  height: number
  blurScore: number
  brightness: number
  glareRatio: number
  issues: string[]
  suggestions: string[]
}

export interface AiFoodLabelResponse {
  extractedNutrition: NutritionFieldSet
  ingredients: string[]
  allergens: string[]
  confidence: number | null
  fieldConfidence?: Record<string, number>
  fieldStatus?: Record<string, 'high' | 'low' | 'missing'>
  missingFields?: string[]
  rawOcrText?: string | null
  imageQuality?: ImageQualityResult[]
  warnings: string[]
}

export interface AiLabReportResponse {
  reportDate: string | null
  extractionMethod: 'pymupdf' | 'tesseract'
  markers: Array<{
    markerName: string
    value: string | null
    unit: string | null
    referenceRange: string | null
    uncertain: boolean
  }>
  warnings: string[]
}

export interface AiChatResponse {
  answer: string
  sources: Array<{ title: string; organization: string; snippet: string }>
  disclaimer: string
}

export type OllamaLanguage = 'en' | 'kn' | 'hi'

export interface NutriGradeLabelPayload {
  grade: 'A' | 'B' | 'C' | 'D'
  score?: number | null
  sugarPercent?: number | null
  totalSugarG?: number | null
  servingSize?: string | null
  productName?: string | null
}

export interface AiOllamaStatusResponse {
  available: boolean
  baseUrl: string
  model: string
  installedModels: string[]
  supportedLanguages: string[]
}

export interface AiOllamaChatResponse {
  answer: string
  language: OllamaLanguage
  modelUsed: string
  responseTimeMs: number
  usedOllama: boolean
  nutriGrade?: NutriGradeLabelPayload | null
  sources: Array<{ title: string; organization: string; snippet: string }>
  disclaimer: string
}

export async function extractFoodLabelWithAi(
  buffer: Buffer,
  filename: string,
  mimetype: string,
): Promise<AiFoodLabelResponse> {
  const form = new FormData()
  form.append('file', buffer, { filename, contentType: mimetype })
  const { data } = await aiHttp.post<AiFoodLabelResponse>(
    '/extract/food-label',
    form,
    { headers: form.getHeaders() },
  )
  return data
}

export async function extractFoodLabelMultiWithAi(
  files: Array<{ buffer: Buffer; originalname: string; mimetype: string }>,
): Promise<AiFoodLabelResponse> {
  const form = new FormData()
  for (const file of files) {
    form.append('files', file.buffer, {
      filename: file.originalname,
      contentType: file.mimetype,
    })
  }
  const { data } = await aiHttp.post<AiFoodLabelResponse>(
    '/extract/food-label/multi',
    form,
    { headers: form.getHeaders() },
  )
  return data
}

export async function extractLabReportWithAi(
  buffer: Buffer,
  filename: string,
  mimetype: string,
): Promise<AiLabReportResponse> {
  const form = new FormData()
  form.append('file', buffer, { filename, contentType: mimetype })
  const { data } = await aiHttp.post<AiLabReportResponse>(
    '/extract/lab-report',
    form,
    { headers: form.getHeaders() },
  )
  return data
}

export async function explainNutritionWithAi(payload: {
  topic: string
  items: Array<{ name: string; score: number; reason: string }>
  goals: string[]
}): Promise<{ summary: string; explanations: Record<string, string> } | null> {
  try {
    const { data } = await aiHttp.post<{
      summary: string
      explanations: Record<string, string>
    }>('/explain/nutrition', payload, { timeout: 6000 })
    return data
  } catch {
    // Graceful fallback: recommendations must still work deterministically if AI explanation service is unreachable.
    return null
  }
}

export async function askChatbotWithAi(payload: {
  message: string
  userContext: {
    dietaryPreferences: string[]
    allergies: string[]
    healthGoals: string[]
    attachedScanSummary?: string | null
    attachedReportSummary?: string | null
  }
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  allowExternalProcessing: boolean
}): Promise<AiChatResponse> {
  const { data } = await aiHttp.post<AiChatResponse>('/chat', payload)
  return data
}

export async function getOllamaAgentStatusWithAi(): Promise<AiOllamaStatusResponse> {
  const { data } = await aiHttp.get<AiOllamaStatusResponse>(
    '/ollama-agent/status',
    { timeout: 5000 },
  )
  return data
}

export async function askOllamaAgentWithAi(payload: {
  message: string
  language: OllamaLanguage
  userContext: {
    dietaryPreferences: string[]
    allergies: string[]
    healthGoals: string[]
    attachedScanSummary?: string | null
    attachedReportSummary?: string | null
  }
  history: Array<{ role: 'user' | 'assistant'; content: string }>
  nutriGrade?: NutriGradeLabelPayload | null
}): Promise<AiOllamaChatResponse> {
  const { data } = await aiHttp.post<AiOllamaChatResponse>(
    '/ollama-agent/chat',
    payload,
    { timeout: 20000 },
  )
  return data
}

export async function getOllamaScanGradeWithAi(payload: {
  language: OllamaLanguage
  userContext: {
    dietaryPreferences: string[]
    allergies: string[]
    healthGoals: string[]
    attachedScanSummary?: string | null
    attachedReportSummary?: string | null
  }
  nutriGrade: NutriGradeLabelPayload
}): Promise<AiOllamaChatResponse> {
  const { data } = await aiHttp.post<AiOllamaChatResponse>(
    '/ollama-agent/scan-grade',
    payload,
    { timeout: 20000 },
  )
  return data
}
