import {
  AlertCircle,
  BookOpen,
  BotMessageSquare,
  Loader2,
  Send,
} from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { StatusBadge } from '../components/ui/StatusBadge'
import {
  fetchTrackingTrends,
  sendChatMessage,
  submitAiResponseFeedback,
} from '../services/nutriDataService'
import type { ChatMessage, LabelScan, LabReport } from '../types/api'

const SUGGESTED_PROMPTS = [
  'How should I read added sugar vs total sugar on a food label?',
  'What are general protein and fiber food sources for vegetarians?',
  'Why does sodium matter on packaged snacks?',
]

export function ChatPage() {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([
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
    }
  }, [])

  async function submitQuestion(question: string) {
    const trimmed = question.trim()
    if (!trimmed || sending) return

    setError(null)
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setSending(true)

    try {
      const response = await sendChatMessage(
        trimmed,
        sessionId,
        allowExternalProcessing,
        {
          scanId: attachedScanId || undefined,
          reportId: attachedReportId || undefined,
        },
      )
      setSessionId(response.sessionId)
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        sources: response.sources,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, assistantMsg])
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
          subtitle="Grounded in WHO, USDA FoodData Central, and FDA nutrition-label guidance"
          action={
            <StatusBadge tone="info">
              <BotMessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Source-Grounded</span>
            </StatusBadge>
          }
        />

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

          <form onSubmit={handleSubmit} className="flex gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a nutrition or food-label question..."
              maxLength={800}
              className="flex-1 rounded-xl border border-border bg-white px-4 py-2.5 text-sm focus:border-sky-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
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
    </div>
  )
}
