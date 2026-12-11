import { apiClient } from '../services/apiClient'
import type { OllamaLanguage } from '../types/api'

export interface LanguageOption {
  code: OllamaLanguage
  label: string
  nativeLabel: string
  bcp47: string
}

export const VOICE_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', bcp47: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', bcp47: 'hi-IN' },
]

export function getBcp47ForLanguage(lang: OllamaLanguage): string {
  return VOICE_LANGUAGES.find((l) => l.code === lang)?.bcp47 ?? 'en-IN'
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike
  isFinal: boolean
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionErrorEventLike {
  error?: string
}

export interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

let activeAudioElement: HTMLAudioElement | null = null
let activeAudioUrl: string | null = null

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('speechSynthesis' in window || typeof Audio !== 'undefined')
  )
}

export function startVoiceRecognition(params: {
  language: OllamaLanguage
  onTranscript: (text: string) => void
  onError?: (message: string) => void
  onEnd?: () => void
}): SpeechRecognitionLike | null {
  const Ctor = getSpeechRecognitionCtor()
  if (!Ctor) {
    params.onError?.(
      'Voice input is not supported in this browser. Try Chrome or Edge.',
    )
    return null
  }

  const recognition = new Ctor()
  recognition.lang = getBcp47ForLanguage(params.language)
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.continuous = false

  recognition.onresult = (event) => {
    const first = event.results?.[0]?.[0]?.transcript?.trim()
    if (first) {
      params.onTranscript(first)
    }
  }

  recognition.onerror = (event) => {
    const code = event.error ?? 'unknown'
    if (code === 'not-allowed') {
      params.onError?.('Microphone permission denied. Allow mic access to speak.')
    } else if (code === 'no-speech') {
      params.onError?.('No speech detected. Please try speaking again.')
    } else if (code !== 'aborted') {
      params.onError?.(`Voice recognition error (${code}).`)
    }
  }

  recognition.onend = () => {
    params.onEnd?.()
  }

  recognition.start()
  return recognition
}

export function stopSpeechOutput(): void {
  if (activeAudioElement) {
    activeAudioElement.pause()
    activeAudioElement.currentTime = 0
    activeAudioElement = null
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl)
    activeAudioUrl = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

function speakWithBrowserSynthesis(params: {
  text: string
  language: OllamaLanguage
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
}): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    params.onError?.()
    return false
  }
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(params.text)
  const targetLang = getBcp47ForLanguage(params.language)
  utterance.lang = targetLang
  utterance.rate = params.language === 'en' ? 1.0 : 0.94
  utterance.pitch = 1.0

  const voices = window.speechSynthesis.getVoices()
  const langPrefix = params.language.toLowerCase()
  const matchingVoices = voices.filter(
    (v) =>
      v.lang.toLowerCase() === targetLang.toLowerCase() ||
      v.lang.toLowerCase().startsWith(langPrefix),
  )
  const preferredVoice =
    matchingVoices.find((v) => /natural|online|google|sapna|gagan/i.test(v.name)) ??
    matchingVoices[0]

  if (preferredVoice) {
    utterance.voice = preferredVoice
  }

  utterance.onstart = () => params.onStart?.()
  utterance.onend = () => params.onEnd?.()
  utterance.onerror = () => params.onError?.()

  window.speechSynthesis.speak(utterance)
  return true
}

export function speakText(params: {
  text: string
  language: OllamaLanguage
  onStart?: () => void
  onEnd?: () => void
  onError?: () => void
}): boolean {
  if (!params.text.trim()) return false

  stopSpeechOutput()

  const cleanText = params.text.replace(/[*_`#]+/g, ' ').trim()

  void (async () => {
    try {
      const res = await apiClient.post<Blob>(
        '/voice-agent/tts',
        { text: cleanText.slice(0, 1400), language: params.language },
        { responseType: 'blob', timeout: 15000 },
      )
      const blob = res.data
      if (blob && blob.size > 0) {
        const url = URL.createObjectURL(blob)
        activeAudioUrl = url
        const audio = new Audio(url)
        activeAudioElement = audio
        audio.onplay = () => params.onStart?.()
        audio.onended = () => {
          stopSpeechOutput()
          params.onEnd?.()
        }
        audio.onerror = () => {
          stopSpeechOutput()
          speakWithBrowserSynthesis({ ...params, text: cleanText })
        }
        await audio.play()
        return
      }
    } catch {
      // Fall back to browser speechSynthesis if neural TTS endpoint is unavailable
    }
    speakWithBrowserSynthesis({ ...params, text: cleanText })
  })()

  return true
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const base64 = result.includes(',') ? result.split(',')[1] : result
      if (!base64) {
        reject(new Error('Failed to read file as base64.'))
        return
      }
      resolve(base64)
    }
    reader.onerror = () => reject(new Error('Could not read selected file.'))
    reader.readAsDataURL(file)
  })
}
