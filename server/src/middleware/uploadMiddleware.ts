import path from 'node:path'
import multer from 'multer'
import { AppError } from '../utils/AppError.js'

const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

const REPORT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const REPORT_EXTS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp'])

function createMemoryUpload(
  allowedMimes: Set<string>,
  allowedExts: Set<string>,
  maxSizeBytes: number,
  maxFiles = 1,
) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSizeBytes, files: maxFiles },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase()
      if (!allowedMimes.has(file.mimetype) || !allowedExts.has(ext)) {
        cb(
          new AppError(
            400,
            'INVALID_FILE_TYPE',
            'Unsupported file type. SVG and HTML files are not permitted.',
          ),
        )
        return
      }
      cb(null, true)
    },
  })
}

export const uploadImageMiddleware = createMemoryUpload(
  IMAGE_MIMES,
  IMAGE_EXTS,
  5 * 1024 * 1024,
  1,
)

export const uploadMultiImageMiddleware = createMemoryUpload(
  IMAGE_MIMES,
  IMAGE_EXTS,
  5 * 1024 * 1024,
  5,
)

export const uploadReportMiddleware = createMemoryUpload(
  REPORT_MIMES,
  REPORT_EXTS,
  10 * 1024 * 1024,
)
