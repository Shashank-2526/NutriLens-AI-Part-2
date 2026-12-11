import axios from 'axios'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'
import {
  getCurrentUser,
  googleAuthCallback,
  login,
  register,
  startGoogleAuth,
} from '../controllers/authController.js'
import { sendChatMessage } from '../controllers/chatController.js'
import {
  getOllamaAgentStatus,
  getOllamaScanGrade,
  sendOllamaAgentMessage,
} from '../controllers/ollamaAgentController.js'
import {
  runOllamaVisionAnalysis,
  runOllamaVoiceAgent,
  type VoiceLang,
} from '../services/voiceAgentService.js'
import {
  getFeedbackSummary,
  submitAiResponseFeedback,
  submitRecommendationFeedback,
  submitScanFeedback,
} from '../controllers/feedbackController.js'
import {
  deleteMealPlan,
  editMealSlot,
  generateMealPlan,
  listMealPlans,
  swapMealSlot,
  toggleGroceryItem,
  updateMealPlan,
} from '../controllers/mealPlanController.js'
import {
  compareScans,
  confirmScan,
  deleteScan,
  getScan,
  lookupBarcode,
  replaceScanImage,
  uploadMultiScan,
  uploadScan,
} from '../controllers/nutriScanController.js'
import {
  getProfile,
  recordBmi,
  updateProfile,
} from '../controllers/profileController.js'
import { generateRecommendations } from '../controllers/recommendationController.js'
import {
  confirmReport,
  deleteReport,
  getReport,
  renameReport,
  uploadReport,
} from '../controllers/reportController.js'
import { getTrends } from '../controllers/trackingController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import {
  uploadImageMiddleware,
  uploadMultiImageMiddleware,
  uploadReportMiddleware,
} from '../middleware/uploadMiddleware.js'

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
})

const aiActionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many AI/upload requests. Please wait a few minutes.',
    },
  },
})

export const apiRouter = Router()

apiRouter.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: { service: 'nutrilens-server', status: 'ok' },
  })
})

apiRouter.post('/auth/register', authLimiter, register)
apiRouter.post('/auth/login', authLimiter, login)
apiRouter.get('/auth/google', startGoogleAuth)
apiRouter.get('/auth/google/callback', googleAuthCallback)
apiRouter.get('/auth/me', requireAuth, getCurrentUser)

apiRouter.get('/profile', requireAuth, getProfile)
apiRouter.put('/profile', requireAuth, updateProfile)
apiRouter.post('/health/bmi', requireAuth, recordBmi)

apiRouter.post(
  '/nutriscan/scans',
  requireAuth,
  aiActionLimiter,
  uploadImageMiddleware.single('image'),
  uploadScan,
)
apiRouter.post(
  '/nutriscan/scans/multi',
  requireAuth,
  aiActionLimiter,
  uploadMultiImageMiddleware.array('images', 5),
  uploadMultiScan,
)
apiRouter.post('/nutriscan/barcode', requireAuth, aiActionLimiter, lookupBarcode)
apiRouter.get('/nutriscan/scans/:id', requireAuth, getScan)
apiRouter.delete('/nutriscan/scans/:id', requireAuth, deleteScan)
apiRouter.post('/nutriscan/scans/:id/confirm', requireAuth, confirmScan)
apiRouter.post(
  '/nutriscan/scans/:id/replace-image',
  requireAuth,
  aiActionLimiter,
  uploadImageMiddleware.single('image'),
  replaceScanImage,
)
apiRouter.post('/nutriscan/compare', requireAuth, compareScans)

apiRouter.post(
  '/recommendations/generate',
  requireAuth,
  generateRecommendations,
)

apiRouter.post(
  '/reports',
  requireAuth,
  aiActionLimiter,
  uploadReportMiddleware.single('file'),
  uploadReport,
)
apiRouter.get('/reports/:id', requireAuth, getReport)
apiRouter.patch('/reports/:id', requireAuth, renameReport)
apiRouter.delete('/reports/:id', requireAuth, deleteReport)
apiRouter.post('/reports/:id/confirm', requireAuth, confirmReport)

apiRouter.post('/chat', requireAuth, aiActionLimiter, sendChatMessage)
apiRouter.get('/ollama-agent/status', requireAuth, getOllamaAgentStatus)
apiRouter.post('/ollama-agent/chat', requireAuth, aiActionLimiter, sendOllamaAgentMessage)
apiRouter.post('/ollama-agent/scan-grade', requireAuth, aiActionLimiter, getOllamaScanGrade)

apiRouter.post('/voice-agent/chat', async (req, res, next) => {
  try {
    const { message, language, labContext } = (req.body ?? {}) as {
      message?: string
      language?: VoiceLang
      labContext?: string
    }
    const clean = typeof message === 'string' ? message.trim() : ''
    if (!clean) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'message is required.' },
      })
      return
    }
    const result = await runOllamaVoiceAgent({
      message: clean,
      preferredLanguage: language ?? 'en',
      labContext,
    })
    res.status(200).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
})

apiRouter.post('/voice-agent/vision', async (req, res, next) => {
  try {
    const { imageBase64, prompt, language } = (req.body ?? {}) as {
      imageBase64?: string
      prompt?: string
      language?: VoiceLang
    }
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'imageBase64 is required.' },
      })
      return
    }
    const result = await runOllamaVisionAnalysis({
      imageBase64,
      prompt,
      preferredLanguage: language ?? 'en',
    })
    res.status(200).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
})

apiRouter.post('/voice-agent/tts', async (req, res, next) => {
  try {
    const { text, language } = (req.body ?? {}) as {
      text?: string
      language?: VoiceLang
    }
    const clean = typeof text === 'string' ? text.trim() : ''
    if (!clean) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'text is required.' },
      })
      return
    }
    const ttsRes = await axios.post<ArrayBuffer>(
      `${env.aiServiceUrl}/ollama-agent/tts`,
      { text: clean.slice(0, 1400), language: language ?? 'kn' },
      { responseType: 'arraybuffer', timeout: 15000 },
    )
    res.setHeader('Content-Type', 'audio/mpeg')
    res.status(200).send(Buffer.from(ttsRes.data))
  } catch (err) {
    next(err)
  }
})
apiRouter.get('/tracking/trends', requireAuth, getTrends)

apiRouter.post('/feedback/scan', requireAuth, submitScanFeedback)
apiRouter.post('/feedback/ai-response', requireAuth, submitAiResponseFeedback)
apiRouter.post(
  '/feedback/recommendation',
  requireAuth,
  submitRecommendationFeedback,
)
apiRouter.get('/feedback/summary', requireAuth, getFeedbackSummary)

apiRouter.post('/meal-plans/generate', requireAuth, generateMealPlan)
apiRouter.get('/meal-plans', requireAuth, listMealPlans)
apiRouter.patch('/meal-plans/:id', requireAuth, updateMealPlan)
apiRouter.delete('/meal-plans/:id', requireAuth, deleteMealPlan)
apiRouter.post('/meal-plans/:id/swap', requireAuth, swapMealSlot)
apiRouter.patch('/meal-plans/:id/meal', requireAuth, editMealSlot)
apiRouter.patch('/meal-plans/:id/grocery', requireAuth, toggleGroceryItem)
