import { BotMessageSquare, Loader2, Send, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { sendChatMessage } from '../../services/nutriDataService'

export function HelpChatbotFab() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string }>
  >([
    {
      role: 'assistant',
      text: 'Hi! Ask me a quick nutrition or label question anytime.',
    },
  ])

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    const q = input.trim()
    if (!q || sending) return
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', text: q }])
    setSending(true)
    try {
      const res = await sendChatMessage(q, null, false)
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Could not reach AI assistant right now. Try the full AI Nutrition Assistant page.',
        },
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed right-5 bottom-5 z-40">
      {open ? (
        <div className="panel mb-3 flex h-96 w-80 flex-col overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between border-b border-line bg-hero-green px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <BotMessageSquare className="h-4 w-4" />
              <span className="text-xs font-semibold">Nutri Help</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Nutri Help"
              className="rounded p-1 hover:bg-white/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-xl px-3 py-2 ${
                  m.role === 'user'
                    ? 'ml-6 bg-green text-white'
                    : 'mr-6 border border-line bg-subtle text-heading'
                }`}
              >
                {m.text}
              </div>
            ))}
            {sending ? (
              <div className="flex items-center gap-1.5 text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Thinking...</span>
              </div>
            ) : null}
          </div>
          <form
            onSubmit={(e) => void handleSend(e)}
            className="flex gap-2 border-t border-line p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Nutri..."
              className="flex-1 rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send"
              className="rounded-lg bg-green p-2 text-white hover:bg-green-deep disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn-primary-forest rounded-full px-4 shadow-lg"
      >
        <BotMessageSquare className="h-4 w-4" />
        <span>Nutri Help</span>
      </button>
    </div>
  )
}
