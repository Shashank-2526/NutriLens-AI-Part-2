import {
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  fetchOllamaScanGrade,
  sendOllamaAgentMessage,
} from '../../services/nutriDataService'
import type {
  LabelScan,
  NutriGradeLabelInfo,
  OllamaAgentResponse,
  OllamaLanguage,
} from '../../types/api'
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeechOutput,
  VOICE_LANGUAGES,
  type SpeechRecognitionLike,
} from '../../utils/voiceSupport'
import { Card, CardBody, CardHeader } from '../ui/Card'
import { StatusBadge } from '../ui/StatusBadge'
import { NutriGradeLabelCard } from './NutriGradeLabelCard'

interface OllamaScanVoicePanelProps {
  scan: LabelScan
}

function computeLocalGradeInfo(scan: LabelScan): NutriGradeLabelInfo {
  const n = scan.confirmedNutrition ?? scan.extractedNutrition
  const servingMatch = n.servingSize?.match(/(\d+(?:\.\d+)?)\s*(?:g|ml)\b/i)
  const servingAmt = servingMatch ? Number(servingMatch[1]) : null
  const sugarPercent =
    n.totalSugarG !== null && n.totalSugarG !== undefined
      ? servingAmt && servingAmt > 0
        ? Math.round((n.totalSugarG / servingAmt) * 100 * 10) / 10
        : Math.round(n.totalSugarG * 10) / 10
      : null

  return {
    grade: scan.scoreBreakdown?.grade ?? 'B',
    score: scan.scoreBreakdown?.score ?? null,
    sugarPercent,
    totalSugarG: n.totalSugarG ?? null,
    servingSize: n.servingSize ?? null,
    productName: n.productName ?? null,
  }
}

export function OllamaScanVoicePanel({ scan }: OllamaScanVoicePanelProps) {
  const [language, setLanguage] = useState<OllamaLanguage>('en')
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<OllamaAgentResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  const [listening, setListening] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const fallbackGradeInfo = useMemo(() => computeLocalGradeInfo(scan), [scan])
  const displayGrade = response?.nutriGrade ?? fallbackGradeInfo

  useEffect(() => {
    let active = true
    async function loadScanGradeSummary() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetchOllamaScanGrade(scan.id, language)
        if (!active) return
        setResponse(res)
        if (autoSpeak && res.reply) {
          speakText({
            text: res.reply,
            language,
            onStart: () => setSpeaking(true),
            onEnd: () => setSpeaking(false),
            onError: () => setSpeaking(false),
          })
        }
      } catch (err) {
        if (!active) return
        setError(
          err instanceof Error
            ? err.message
            : 'Could not reach Local Ollama Agent.',
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadScanGradeSummary()

    return () => {
      active = false
      recognitionRef.current?.abort()
      stopSpeechOutput()
    }
  }, [scan.id, language])

  function handleSpeakToggle() {
    if (speaking) {
      stopSpeechOutput()
      setSpeaking(false)
      return
    }
    if (!response?.reply) return
    speakText({
      text: response.reply,
      language,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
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
        setQuestion(text)
        void askFollowUp(text)
      },
      onError: (msg) => {
        setError(msg)
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
  }

  async function askFollowUp(text: string) {
    const trimmed = text.trim()
    if (!trimmed || loading) return
    setLoading(true)
    setError(null)
    try {
      const res = await sendOllamaAgentMessage(trimmed, language, sessionId, {
        scanId: scan.id,
      })
      setSessionId(res.sessionId ?? null)
      setResponse(res)
      setQuestion('')
      if (autoSpeak && res.reply) {
        speakText({
          text: res.reply,
          language,
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
          onError: () => setSpeaking(false),
        })
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to get Ollama response.',
      )
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void askFollowUp(question)
  }

  return (
    <Card className="border-emerald-200/80 dark:border-emerald-500/30">
      <CardHeader
        title="Nutri-Grade & Local Ollama Voice Agent"
        subtitle="Fast on-device response with Hindi & English voice support"
        action={
          <div className="flex flex-wrap items-center gap-1.5">
            {VOICE_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  language === lang.code
                    ? 'bg-[#0f2942] text-white dark:bg-emerald-600'
                    : 'border border-border bg-surface text-ink-muted hover:text-navy-900'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
          </div>
        }
      />

      <CardBody className="space-y-4">
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-surface/60 p-4 sm:flex-row sm:items-center">
          <NutriGradeLabelCard gradeInfo={displayGrade} />

          <div className="flex flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={response?.usedOllama ? 'success' : 'info'}>
                <Sparkles className="h-3 w-3" />
                <span>
                  {response?.modelUsed
                    ? `Ollama (${response.modelUsed})`
                    : 'Local Ollama'}
                </span>
              </StatusBadge>
              {response?.responseTimeMs ? (
                <span className="text-[11px] font-medium text-ink-muted">
                  {response.responseTimeMs} ms
                </span>
              ) : null}
              <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[11px] text-ink-muted">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="rounded border-border"
                />
                Auto-speak
              </label>
            </div>

            {loading ? (
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-brand-green-dark" />
                <span>Generating quick {language.toUpperCase()} label & grade response...</span>
              </div>
            ) : response ? (
              <div className="space-y-2">
                <p className="whitespace-pre-line text-sm leading-relaxed text-ink">
                  {response.reply}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {isSpeechSynthesisSupported() ? (
                    <button
                      type="button"
                      onClick={handleSpeakToggle}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-surface"
                    >
                      {speaking ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-rose-600" />
                          <span>Stop Voice</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-brand-green-dark" />
                          <span>Listen ({VOICE_LANGUAGES.find((l) => l.code === language)?.nativeLabel})</span>
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            ) : null}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              language === 'hi'
                ? 'इस उत्पाद के बारे में हिन्दी में पूछें...'
                : 'Ask local Ollama about this scan...'
            }
            className="flex-1 rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-ink focus:border-brand-green focus:outline-none"
          />
          {isSpeechRecognitionSupported() ? (
            <button
              type="button"
              onClick={handleVoiceInput}
              aria-label={listening ? 'Stop voice input' : 'Start voice input'}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                listening
                  ? 'bg-rose-600 text-white'
                  : 'border border-border bg-surface text-navy-900 hover:bg-card'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="h-4 w-4" />
                  <span>Listening</span>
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
            disabled={loading || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a3c5c] disabled:opacity-50 dark:bg-emerald-600"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </CardBody>
    </Card>
  )
}
