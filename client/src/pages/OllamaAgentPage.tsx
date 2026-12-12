import {
  AlertCircle,
  BookOpen,
  Cpu,
  Loader2,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { NutriGradeLabelCard } from '../components/nutriscan/NutriGradeLabelCard'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  fetchOllamaAgentStatus,
  fetchTrackingTrends,
  sendOllamaAgentMessage,
  submitAiResponseFeedback,
} from '../services/nutriDataService'
import type {
  ChatSource,
  LabelScan,
  LabReport,
  NutriGradeLabelInfo,
  OllamaAgentStatus,
  OllamaLanguage,
} from '../types/api'
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeechOutput,
  VOICE_LANGUAGES,
  type SpeechRecognitionLike,
} from '../utils/voiceSupport'

interface OllamaMessageItem {
  id: string
  role: 'user' | 'assistant'
  content: string
  language: OllamaLanguage
  modelUsed?: string
  responseTimeMs?: number
  nutriGrade?: NutriGradeLabelInfo | null
  sources?: ChatSource[]
  createdAt: string
}

const SUGGESTED_PROMPTS_BY_LANG: Record<OllamaLanguage, string[]> = {
  en: [
    'Explain my attached scan Nutri-Grade and sugar percentage.',
    'What are quick high-protein vegetarian breakfast ideas?',
    'How much added sugar should I limit daily?',
  ],
  kn: [
    'ನನ್ನ ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ಆಹಾರದ ನ್ಯೂಟ್ರಿ-ಗ್ರೇಡ್ ಮತ್ತು ಸಕ್ಕರೆ ಪ್ರಮಾಣ ವಿವರಿಸಿ.',
    'ಸಸ್ಯಾಹಾರಿಗಳಿಗೆ ಉತ್ತಮ ಪ್ರೋಟೀನ್ ಆಹಾರಗಳು ಯಾವುವು?',
    'ಪ್ಯಾಕ್ ಮಾಡಿದ ತಿಂಡಿಗಳಲ್ಲಿ ಸೋಡಿಯಂ ಏಕೆ ಮುಖ್ಯ?',
  ],
  hi: [
    'मेरे स्कैन किए गए उत्पाद का न्यूट्री-ग्रेड और चीनी प्रतिशत बताएं।',
    'शाकाहारी लोगों के लिए प्रोटीन और फाइबर के अच्छे स्रोत क्या हैं?',
    'पैकेज्ड स्नैक्स में अतिरिक्त चीनी से कैसे बचें?',
  ],
}

export function OllamaAgentPage() {
  const [language, setLanguage] = useState<OllamaLanguage>('en')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [status, setStatus] = useState<OllamaAgentStatus | null>(null)
  const [messages, setMessages] = useState<OllamaMessageItem[]>([
    {
      id: 'ollama-welcome',
      role: 'assistant',
      language: 'en',
      content:
        'Hello! I am NutriLens AI Local Ollama Voice Agent. Choose English, ಕನ್ನಡ, or हिन्दी to ask nutrition questions by text or voice with fast local responses.',
      createdAt: new Date().toISOString(),
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [listening, setListening] = useState(false)
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [scans, setScans] = useState<LabelScan[]>([])
  const [reports, setReports] = useState<LabReport[]>([])
  const [attachedScanId, setAttachedScanId] = useState('')
  const [attachedReportId, setAttachedReportId] = useState('')
  const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => {
    let active = true
    async function loadInitial() {
      try {
        const [ollamaStatus, trends] = await Promise.all([
          fetchOllamaAgentStatus(),
          fetchTrackingTrends('all'),
        ])
        if (!active) return
        setStatus(ollamaStatus)
        setScans(trends.recentScans)
        setReports(trends.recentReports)
      } catch {
        // Keep agent usable even if preload partially fails
      }
    }
    void loadInitial()
    return () => {
      active = false
      recognitionRef.current?.abort()
      stopSpeechOutput()
    }
  }, [])

  const attachedScan = useMemo(
    () => scans.find((s) => s.id === attachedScanId) ?? null,
    [scans, attachedScanId],
  )

  const attachedGradePreview = useMemo<NutriGradeLabelInfo | null>(() => {
    if (!attachedScan) return null
    const n = attachedScan.confirmedNutrition ?? attachedScan.extractedNutrition
    const servingMatch = n.servingSize?.match(/(\d+(?:\.\d+)?)\s*(?:g|ml)\b/i)
    const servingAmt = servingMatch ? Number(servingMatch[1]) : null
    const sugarPercent =
      n.totalSugarG !== null && n.totalSugarG !== undefined
        ? servingAmt && servingAmt > 0
          ? Math.round((n.totalSugarG / servingAmt) * 100 * 10) / 10
          : Math.round(n.totalSugarG * 10) / 10
        : null
    return {
      grade: attachedScan.scoreBreakdown?.grade ?? 'B',
      score: attachedScan.scoreBreakdown?.score ?? null,
      sugarPercent,
      totalSugarG: n.totalSugarG ?? null,
      servingSize: n.servingSize ?? null,
      productName: n.productName ?? null,
    }
  }, [attachedScan])

  function handleSpeakMessage(msgId: string, text: string, msgLang: OllamaLanguage) {
    if (speakingMsgId === msgId) {
      stopSpeechOutput()
      setSpeakingMsgId(null)
      return
    }
    speakText({
      text,
      language: msgLang,
      onStart: () => setSpeakingMsgId(msgId),
      onEnd: () => setSpeakingMsgId(null),
      onError: () => setSpeakingMsgId(null),
    })
  }

  function handleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    setError(null)
    setListening(true)
    recognitionRef.current = startVoiceRecognition({
      language,
      onTranscript: (text) => {
        setInput(text)
        void submitQuestion(text)
      },
      onError: (msg) => {
        setError(msg)
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
  }

  async function submitQuestion(question: string) {
    const trimmed = question.trim()
    if (!trimmed || sending) return

    setError(null)
    const userMsg: OllamaMessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      language,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    try {
      const response = await sendOllamaAgentMessage(
        trimmed,
        language,
        sessionId,
        {
          scanId: attachedScanId || undefined,
          reportId: attachedReportId || undefined,
        },
      )
      if (response.sessionId) setSessionId(response.sessionId)
      const msgId = `ollama-${Date.now()}`
      const assistantMsg: OllamaMessageItem = {
        id: msgId,
        role: 'assistant',
        content: response.reply,
        language: response.language,
        modelUsed: response.modelUsed,
        responseTimeMs: response.responseTimeMs,
        nutriGrade: response.nutriGrade,
        sources: response.sources,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, assistantMsg])
      if (autoSpeak && response.reply) {
        speakText({
          text: response.reply,
          language: response.language,
          onStart: () => setSpeakingMsgId(msgId),
          onEnd: () => setSpeakingMsgId(null),
          onError: () => setSpeakingMsgId(null),
        })
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach Local Ollama Voice Agent.',
      )
    } finally {
      setSending(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitQuestion(input)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="flex h-[72vh] flex-col lg:col-span-8">
        <CardHeader
          title="Local Ollama Voice Agent"
          subtitle="Fast on-device AI with Kannada (ಕನ್ನಡ), Hindi (हिन्दी) & English voice support"
          action={
            <div className="flex items-center gap-2">
              <StatusBadge tone={status?.available ? 'success' : 'warning'}>
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {status?.available ? `Ollama · ${status.model}` : 'Offline Fallback'}
                </span>
              </StatusBadge>
            </div>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-6 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-ink-muted">Language:</span>
            {VOICE_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  language === lang.code
                    ? 'bg-[#0f2942] text-white dark:bg-emerald-600'
                    : 'border border-border bg-card text-ink-muted hover:text-navy-900'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink-muted">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
              className="rounded border-border"
            />
            Auto-speak replies
          </label>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'
              }
            >
              <div
                className={
                  msg.role === 'user'
                    ? 'max-w-[85%] rounded-2xl bg-[#0f2942] px-4 py-3 text-sm text-white dark:bg-emerald-600'
                    : 'max-w-[88%] rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink'
                }
              >
                {msg.role === 'assistant' && msg.nutriGrade ? (
                  <div className="mb-3">
                    <NutriGradeLabelCard gradeInfo={msg.nutriGrade} compact />
                  </div>
                ) : null}

                <p className="whitespace-pre-line leading-relaxed">
                  {msg.content}
                </p>

                {msg.role === 'assistant' ? (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {isSpeechSynthesisSupported() ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeakMessage(msg.id, msg.content, msg.language)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-medium text-navy-900 hover:bg-surface"
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <VolumeX className="h-3 w-3 text-rose-600" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-brand-green-dark" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    ) : null}
                    {msg.responseTimeMs ? (
                      <span className="text-[11px] text-ink-muted">
                        {msg.responseTimeMs} ms
                        {msg.modelUsed ? ` · ${msg.modelUsed}` : ''}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {msg.sources && msg.sources.length > 0 ? (
                  <div className="mt-3 space-y-1.5 border-t border-border pt-2.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-navy-900">
                      <BookOpen className="h-3.5 w-3.5 text-brand-green-dark dark:text-emerald-300" />
                      <span>Trusted Sources</span>
                    </p>
                    {msg.sources.map((src) => (
                      <div
                        key={`${src.organization}-${src.title}`}
                        className="rounded-lg border border-border/60 bg-card px-2.5 py-1.5 text-[11px] text-ink-muted"
                      >
                        <strong className="text-navy-900">
                          {src.organization} — {src.title}:
                        </strong>{' '}
                        {src.snippet}
                      </div>
                    ))}
                  </div>
                ) : null}

                {msg.role === 'assistant' && msg.id !== 'ollama-welcome' ? (
                  <div className="mt-2 flex items-center justify-end gap-2 text-[11px] text-ink-muted">
                    {feedbackSent[msg.id] !== undefined ? (
                      <span>Thanks for your feedback</span>
                    ) : (
                      <>
                        <span>Helpful?</span>
                        <button
                          type="button"
                          onClick={() => {
                            void submitAiResponseFeedback({
                              query: msg.content.slice(0, 200),
                              helpful: true,
                              sessionId: sessionId ?? undefined,
                            })
                            setFeedbackSent((prev) => ({
                              ...prev,
                              [msg.id]: true,
                            }))
                          }}
                          className="rounded border border-border px-1.5 py-0.5 hover:bg-brand-green-soft"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void submitAiResponseFeedback({
                              query: msg.content.slice(0, 200),
                              helpful: false,
                              sessionId: sessionId ?? undefined,
                            })
                            setFeedbackSent((prev) => ({
                              ...prev,
                              [msg.id]: false,
                            }))
                          }}
                          className="rounded border border-border px-1.5 py-0.5 hover:bg-rose-50"
                        >
                          No
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          ))}

          {sending ? (
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-green-dark dark:text-emerald-300" />
              <span>Local Ollama is generating a quick response...</span>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="mx-6 mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-border p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'kn'
                ? 'ಕನ್ನಡದಲ್ಲಿ ಪೋಷಣೆ ಅಥವಾ ಸ್ಕ್ಯಾನ್ ಬಗ್ಗೆ ಕೇಳಿ...'
                : language === 'hi'
                  ? 'हिन्दी में पोषण या स्कैन के बारे में पूछें...'
                  : 'Ask local Ollama about labels, Nutri-Grade, or nutrition...'
            }
            className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-ink focus:border-brand-green focus:outline-none"
          />
          {isSpeechRecognitionSupported() ? (
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label={listening ? 'Stop voice input' : 'Speak in selected language'}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                listening
                  ? 'bg-rose-600 text-white'
                  : 'border border-border bg-surface text-navy-900 hover:bg-card'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="h-4 w-4" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 text-brand-green-dark" />
                  <span>Voice</span>
                </>
              )}
            </button>
          ) : null}
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1a3c5c] disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Send className="h-4 w-4" />
            <span>Send</span>
          </button>
        </form>
      </Card>

      <div className="space-y-6 lg:col-span-4">
        <Card>
          <CardHeader
            title="Attach Scan & Nutri-Grade"
            subtitle="Include a scanned food label or lab report"
          />
          <CardBody className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-ink">Scanned Product</span>
              <select
                value={attachedScanId}
                onChange={(e) => setAttachedScanId(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-ink"
              >
                <option value="">None</option>
                {scans.map((s) => (
                  <option key={s.id} value={s.id}>
                    {(s.confirmedNutrition ?? s.extractedNutrition).productName ??
                      'Food Scan'}{' '}
                    ({s.scoreBreakdown?.grade ?? '—'})
                  </option>
                ))}
              </select>
            </label>

            {attachedGradePreview ? (
              <div className="flex justify-center rounded-xl border border-border bg-surface/60 p-3">
                <NutriGradeLabelCard gradeInfo={attachedGradePreview} compact />
              </div>
            ) : null}

            <label className="block space-y-1">
              <span className="text-xs font-medium text-ink">Lab Report</span>
              <select
                value={attachedReportId}
                onChange={(e) => setAttachedReportId(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-ink"
              >
                <option value="">None</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName}
                  </option>
                ))}
              </select>
            </label>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Quick Voice Prompts"
            subtitle={`Sample questions in ${VOICE_LANGUAGES.find((l) => l.code === language)?.nativeLabel}`}
          />
          <CardBody className="space-y-2">
            {SUGGESTED_PROMPTS_BY_LANG[language].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void submitQuestion(prompt)}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-left text-xs text-ink transition hover:border-brand-green hover:bg-card"
              >
                {prompt}
              </button>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
