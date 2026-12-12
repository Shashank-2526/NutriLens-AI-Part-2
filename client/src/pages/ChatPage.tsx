import {
  AlertCircle,
  BookOpen,
  BotMessageSquare,
  Camera,
  Cpu,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { CameraCaptureModal } from '../components/ui/CameraCaptureModal'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  fetchTrackingTrends,
  sendChatMessage,
  submitAiResponseFeedback,
} from '../services/nutriDataService'
import {
  analyzeImageWithVoiceAgent,
  askVoiceNutritionAgent,
  type VoiceLang,
} from '../services/voiceAgentService'
import type { ChatMessage, LabelScan, LabReport } from '../types/api'
import {
  fileToBase64,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeechOutput,
  VOICE_LANGUAGES,
  type SpeechRecognitionLike,
} from '../utils/voiceSupport'

interface InteractiveChatMessage extends ChatMessage {
  attachmentPreviewUrl?: string
  attachmentName?: string
  language?: VoiceLang
}

const FOLLOW_UP_CHIPS: Record<VoiceLang, string[]> = {
  en: ['Give a healthier swap', 'Explain sugar & sodium', 'Portion size tip'],
  kn: ['Give a healthier swap', 'Explain sugar & sodium', 'Portion size tip'],
  hi: [
    'इसका स्वस्थ विकल्प बताएं',
    'चीनी और सोडियम के बारे में बताएं',
    'सही मात्रा की सलाह दें',
  ],
}

const SUGGESTED_PROMPTS = [
  'How should I read added sugar vs total sugar on a food label?',
  'What are general protein and fiber food sources for vegetarians?',
  'Why does sodium matter on packaged snacks?',
]

export function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<InteractiveChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Hello! I am the NutriLens AI nutrition assistant. Ask me about nutrition labels, food nutrients, or general lab-marker terminology. For medical diagnoses or prescriptions, always consult a qualified doctor.',
      createdAt: new Date().toISOString(),
    },
  ])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [allowExternalProcessing, setAllowExternalProcessing] = useState(false)
  const [scans, setScans] = useState<LabelScan[]>([])
  const [reports, setReports] = useState<LabReport[]>([])
  const [attachedScanId, setAttachedScanId] = useState('')
  const [attachedReportId, setAttachedReportId] = useState('')
  const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [useOllamaVoice, setUseOllamaVoice] = useState(true)
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('en')
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [listening, setListening] = useState(false)
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [attachedFile, setAttachedFile] = useState<{
    file: File
    previewUrl?: string
    isImage: boolean
    textSnippet?: string
  } | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let active = true
    async function loadContextOptions() {
      try {
        const trends = await fetchTrackingTrends('all')
        if (!active) return
        setScans(trends.recentScans)
        setReports(trends.recentReports)
      } catch {
        // Ignore context preload errors; chat remains usable without attachments
      }
    }
    void loadContextOptions()
    return () => {
      active = false
      recognitionRef.current?.abort()
      stopSpeechOutput()
    }
  }, [])

  function handleSpeakMessage(msgId: string, text: string) {
    if (speakingMsgId === msgId) {
      stopSpeechOutput()
      setSpeakingMsgId(null)
      return
    }
    speakText({
      text,
      language: voiceLang,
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
      language: voiceLang,
      onTranscript: (text) => {
        setInput(text)
        void submitQuestion(text, true)
      },
      onError: (msg) => {
        setError(msg)
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
  }

  async function handleFileSelected(file: File) {
    const isImage = file.type.startsWith('image/')
    if (isImage) {
      const previewUrl = URL.createObjectURL(file)
      setAttachedFile({ file, previewUrl, isImage: true })
      return
    }
    let textSnippet = ''
    if (
      file.type.startsWith('text/') ||
      /\.(txt|csv|json|md)$/i.test(file.name)
    ) {
      try {
        textSnippet = (await file.text()).slice(0, 600)
      } catch {
        textSnippet = ''
      }
    }
    setAttachedFile({ file, isImage: false, textSnippet })
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) {
      void handleFileSelected(file)
    }
    e.target.value = ''
  }

  function clearAttachedFile() {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl)
    }
    setAttachedFile(null)
  }

  async function submitQuestion(question: string, viaVoice = false) {
    const trimmed = question.trim()
    const currentAttachment = attachedFile
    if ((!trimmed && !currentAttachment) || sending) return

    const displayPrompt =
      trimmed ||
      (currentAttachment?.isImage
        ? voiceLang === 'hi'
          ? 'इस तस्वीर का विश्लेषण करें और पोषण जानकारी दें।'
          : 'Analyze this food photo or label.'
        : `Review attached file: ${currentAttachment?.file.name}`)

    setError(null)
    const userMsg: InteractiveChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: displayPrompt,
      attachmentPreviewUrl: currentAttachment?.previewUrl,
      attachmentName: currentAttachment?.file.name,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setAttachedFile(null)
    setSending(true)

    try {
      if (currentAttachment?.isImage) {
        const base64 = await fileToBase64(currentAttachment.file)
        const res = await analyzeImageWithVoiceAgent(
          base64,
          displayPrompt,
          voiceLang,
        )
        const msgId = `ai-${Date.now()}`
        setMessages((prev) => [
          ...prev,
          {
            id: msgId,
            role: 'assistant',
            content: res.reply,
            language: res.language,
            createdAt: new Date().toISOString(),
          },
        ])
        if ((autoSpeak || viaVoice) && res.reply) {
          speakText({
            text: res.reply,
            language: res.language,
            onStart: () => setSpeakingMsgId(msgId),
            onEnd: () => setSpeakingMsgId(null),
            onError: () => setSpeakingMsgId(null),
          })
        }
      } else if (useOllamaVoice && !allowExternalProcessing) {
        const selectedScan = scans.find((s) => s.id === attachedScanId)
        const selectedReport = reports.find((r) => r.id === attachedReportId)
        const contextParts: string[] = []
        if (selectedScan) {
          const n = selectedScan.confirmedNutrition ?? selectedScan.extractedNutrition
          contextParts.push(
            `Scan: ${n.productName ?? 'Product'} (${n.calories ?? 'N/A'} kcal, Sugar ${n.totalSugarG ?? 'N/A'}g, Grade ${selectedScan.scoreBreakdown?.grade ?? '—'})`,
          )
        }
        if (selectedReport) {
          contextParts.push(`Lab Report: ${selectedReport.fileName}`)
        }
        if (currentAttachment && !currentAttachment.isImage) {
          contextParts.push(
            `Attached file (${currentAttachment.file.name}): ${currentAttachment.textSnippet || 'uploaded'}`,
          )
        }
        const res = await askVoiceNutritionAgent(
          displayPrompt,
          voiceLang,
          contextParts.join(' | ') || undefined,
        )
        const msgId = `ai-${Date.now()}`
        const assistantMsg: InteractiveChatMessage = {
          id: msgId,
          role: 'assistant',
          content: res.reply,
          language: res.language,
          createdAt: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, assistantMsg])
        if ((autoSpeak || viaVoice) && res.reply) {
          speakText({
            text: res.reply,
            language: res.language,
            onStart: () => setSpeakingMsgId(msgId),
            onEnd: () => setSpeakingMsgId(null),
            onError: () => setSpeakingMsgId(null),
          })
        }
      } else {
        const response = await sendChatMessage(
          displayPrompt,
          sessionId,
          allowExternalProcessing,
          {
            scanId: attachedScanId || undefined,
            reportId: attachedReportId || undefined,
          },
        )
        setSessionId(response.sessionId)
        const msgId = `ai-${Date.now()}`
        const assistantMsg: InteractiveChatMessage = {
          id: msgId,
          role: 'assistant',
          content: response.reply,
          sources: response.sources,
          language: voiceLang,
          createdAt: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, assistantMsg])
        if ((autoSpeak || viaVoice) && response.reply) {
          speakText({
            text: response.reply,
            language: voiceLang,
            onStart: () => setSpeakingMsgId(msgId),
            onEnd: () => setSpeakingMsgId(null),
            onError: () => setSpeakingMsgId(null),
          })
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI nutrition assistant.',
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
          title="AI Nutritionist"
          subtitle="Local Ollama Voice Agent (EN / हिन्दी) & Source-Grounded RAG"
          action={
            <StatusBadge tone={useOllamaVoice ? 'success' : 'info'}>
              {useOllamaVoice ? (
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <BotMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{useOllamaVoice ? 'Ollama Voice' : 'Source-Grounded'}</span>
            </StatusBadge>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-6 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUseOllamaVoice((v) => !v)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                useOllamaVoice
                  ? 'bg-emerald-600 text-white'
                  : 'border border-border bg-card text-ink-muted'
              }`}
            >
              {useOllamaVoice ? 'Ollama Agent: ON' : 'Ollama Agent: OFF'}
            </button>
            {VOICE_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setVoiceLang(lang.code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  voiceLang === lang.code
                    ? 'bg-[#0f2942] text-white dark:bg-emerald-700'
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
            Auto-speak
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
                {msg.attachmentPreviewUrl ? (
                  <img
                    src={msg.attachmentPreviewUrl}
                    alt={msg.attachmentName || 'Attached food photo'}
                    className="mb-2 max-h-44 rounded-xl object-cover"
                  />
                ) : msg.attachmentName ? (
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-xs">
                    <FileText className="h-3.5 w-3.5" />
                    <span>{msg.attachmentName}</span>
                  </div>
                ) : null}

                <p className="whitespace-pre-line leading-relaxed">
                  {msg.content}
                </p>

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

                {msg.role === 'assistant' && isSpeechSynthesisSupported() ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSpeakMessage(msg.id, msg.content)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-navy-900 hover:bg-surface"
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
                    {msg.id !== 'welcome-msg'
                      ? FOLLOW_UP_CHIPS[msg.language ?? voiceLang].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={sending}
                            onClick={() => void submitQuestion(chip)}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-ink-muted hover:border-brand-green hover:text-navy-900 disabled:opacity-50"
                          >
                            <Sparkles className="h-2.5 w-2.5 text-brand-green-dark" />
                            <span>{chip}</span>
                          </button>
                        ))
                      : null}
                  </div>
                ) : null}

                {msg.role === 'assistant' && msg.id !== 'welcome-msg' ? (
                  <div className="mt-2 flex items-center gap-2 border-t border-border/60 pt-2 text-[11px] text-ink-muted">
                    {feedbackSent[msg.id] !== undefined ? (
                      <span className="font-medium text-brand-green-dark">
                        Feedback recorded
                      </span>
                    ) : (
                      <>
                        <span>Helpful?</span>
                        <button
                          type="button"
                          onClick={() => {
                            void submitAiResponseFeedback({
                              sessionId: sessionId ?? undefined,
                              query: msg.content.slice(0, 200),
                              helpful: true,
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
                              sessionId: sessionId ?? undefined,
                              query: msg.content.slice(0, 200),
                              helpful: false,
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
              <Loader2 className="h-4 w-4 animate-spin text-sky-accent" />
              <span>Checking trusted nutrition references...</span>
            </div>
          ) : null}
        </div>

        <div className="border-t border-border p-4">
          {error ? (
            <div
              role="alert"
              className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <select
              value={attachedScanId}
              onChange={(e) => setAttachedScanId(e.target.value)}
              aria-label="Attach scanned product"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-navy-900 dark:bg-slate-900"
            >
              <option value="">Attach food scan (optional)</option>
              {scans.map((s) => (
                <option key={s.id} value={s.id}>
                  {(s.confirmedNutrition ?? s.extractedNutrition).productName ??
                    'Scanned Product'}{' '}
                  ({s.status})
                </option>
              ))}
            </select>
            <select
              value={attachedReportId}
              onChange={(e) => setAttachedReportId(e.target.value)}
              aria-label="Attach lab report"
              className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs text-navy-900 dark:bg-slate-900"
            >
              <option value="">Attach lab report (optional)</option>
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fileName} ({r.markers.length} markers)
                </option>
              ))}
            </select>
          </div>

          <label className="mb-3 flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
            <input
              type="checkbox"
              checked={allowExternalProcessing}
              onChange={(event) =>
                setAllowExternalProcessing(event.target.checked)
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-brand-green focus:ring-sky-accent"
            />
            <span>
              Allow external AI processing. If enabled and configured, your
              message, recent chat history, dietary preferences, allergies, and
              goals will be sent to the provider (OpenAI by default). The
              provider&apos;s privacy and retention terms apply. Leave
              unchecked for local reference-based replies.
            </span>
          </label>

          {attachedFile ? (
            <div className="mb-2.5 flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2 text-xs">
              <div className="flex items-center gap-2.5">
                {attachedFile.previewUrl ? (
                  <img
                    src={attachedFile.previewUrl}
                    alt={attachedFile.file.name}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                ) : (
                  <FileText className="h-5 w-5 text-brand-green-dark" />
                )}
                <span className="max-w-[220px] truncate font-medium text-navy-900">
                  {attachedFile.file.name}
                </span>
              </div>
              <button
                type="button"
                onClick={clearAttachedFile}
                aria-label="Remove attachment"
                className="rounded-lg p-1 text-ink-muted hover:bg-card"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : null}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.txt,.csv,.json,.pdf"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <form onSubmit={handleSubmit} className="flex gap-2">
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              aria-label="Open camera"
              title="Take photo with camera"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-3 py-2.5 text-navy-900 hover:bg-card"
            >
              <Camera className="h-4 w-4 text-brand-green-dark" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach photo or file"
              title="Attach photo or file"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-3 py-2.5 text-navy-900 hover:bg-card"
            >
              <Paperclip className="h-4 w-4 text-brand-green-dark" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                voiceLang === 'hi'
                  ? 'हिन्दी में पूछें या फोटो जोड़ें...'
                  : 'Ask a nutrition question, speak, or attach a photo...'
              }
              maxLength={800}
              className="flex-1 rounded-xl border border-border bg-white px-4 py-2.5 text-sm focus:border-sky-accent focus:outline-none dark:bg-slate-900"
            />
            {isSpeechRecognitionSupported() ? (
              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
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
                    <span>Speak</span>
                  </>
                )}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={sending || (!input.trim() && !attachedFile)}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-green-dark disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </Card>

      <div className="space-y-5 lg:col-span-4">
        <Card>
          <CardHeader
            title="Suggested Questions"
            subtitle="Click any topic to test"
          />
          <CardBody className="space-y-2.5">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void submitQuestion(prompt)}
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-xs font-medium text-navy-900 transition-colors hover:bg-sky-soft disabled:opacity-60"
              >
                {prompt}
              </button>
            ))}
          </CardBody>
        </Card>
      </div>

      {cameraOpen ? (
        <CameraCaptureModal
          title="Capture Food or Label"
          subtitle="Take a photo to analyze with NutriLens Ollama Vision"
          fileNamePrefix="nutri-assistant"
          onCapture={(file) => {
            void handleFileSelected(file)
            setCameraOpen(false)
          }}
          onClose={() => setCameraOpen(false)}
        />
      ) : null}
    </div>
  )
}
