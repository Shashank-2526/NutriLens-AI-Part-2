import {
  BotMessageSquare,
  Camera,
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
import {
  analyzeImageWithVoiceAgent,
  askVoiceNutritionAgent,
  type VoiceLang,
} from '../../services/voiceAgentService'
import {
  fileToBase64,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeechOutput,
  VOICE_LANGUAGES,
  type SpeechRecognitionLike,
} from '../../utils/voiceSupport'
import { CameraCaptureModal } from './CameraCaptureModal'

interface HelpMessage {
  role: 'user' | 'assistant'
  text: string
  lang?: VoiceLang
  previewUrl?: string
  attachmentName?: string
}

const FAB_FOLLOW_UPS: Record<VoiceLang, string[]> = {
  en: ['Healthier option?', 'Sugar check'],
  kn: ['Healthier option?', 'Sugar check'],
  hi: ['स्वस्थ विकल्प?', 'चीनी की जांच'],
}

export function HelpChatbotFab() {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [language, setLanguage] = useState<VoiceLang>('en')
  const [listening, setListening] = useState(false)
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [attachedFile, setAttachedFile] = useState<{
    file: File
    previewUrl?: string
    isImage: boolean
    textSnippet?: string
  } | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [messages, setMessages] = useState<HelpMessage[]>([
    {
      role: 'assistant',
      text: 'Hi! Ask me in English or हिन्दी — or attach a food photo.',
      lang: 'en',
    },
  ])

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort()
      stopSpeechOutput()
    }
  }, [])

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
        textSnippet = (await file.text()).slice(0, 400)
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

  async function sendQuestion(raw: string, viaVoice = false) {
    const q = raw.trim()
    const currentAttachment = attachedFile
    if ((!q && !currentAttachment) || sending) return

    const promptText =
      q ||
      (currentAttachment?.isImage
        ? language === 'hi'
          ? 'इस तस्वीर की पोषण जानकारी बताएं।'
          : 'Analyze this food photo.'
        : `Check file: ${currentAttachment?.file.name}`)

    setInput('')
    setAttachedFile(null)
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: promptText,
        lang: language,
        previewUrl: currentAttachment?.previewUrl,
        attachmentName: currentAttachment?.file.name,
      },
    ])
    setSending(true)
    try {
      const res = currentAttachment?.isImage
        ? await analyzeImageWithVoiceAgent(
            await fileToBase64(currentAttachment.file),
            promptText,
            language,
          )
        : await askVoiceNutritionAgent(
            promptText,
            language,
            currentAttachment && !currentAttachment.isImage
              ? `File (${currentAttachment.file.name}): ${currentAttachment.textSnippet || 'uploaded'}`
              : undefined,
          )
      const nextIdx = messages.length + 1
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.reply, lang: res.language },
      ])
      if (viaVoice && res.reply) {
        speakText({
          text: res.reply,
          language: res.language,
          onStart: () => setSpeakingIdx(nextIdx),
          onEnd: () => setSpeakingIdx(null),
          onError: () => setSpeakingIdx(null),
        })
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Could not reach Ollama voice assistant right now.',
          lang: language,
        },
      ])
    } finally {
      setSending(false)
    }
  }

  function handleSend(e: FormEvent) {
    e.preventDefault()
    void sendQuestion(input, false)
  }

  function handleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    setListening(true)
    recognitionRef.current = startVoiceRecognition({
      language,
      onTranscript: (text) => {
        setInput(text)
        void sendQuestion(text, true)
      },
      onError: () => setListening(false),
      onEnd: () => setListening(false),
    })
  }

  function handleSpeak(idx: number, text: string, msgLang: VoiceLang) {
    if (speakingIdx === idx) {
      stopSpeechOutput()
      setSpeakingIdx(null)
      return
    }
    speakText({
      text,
      language: msgLang,
      onStart: () => setSpeakingIdx(idx),
      onEnd: () => setSpeakingIdx(null),
      onError: () => setSpeakingIdx(null),
    })
  }

  return (
    <div className="fixed right-5 bottom-5 z-40">
      {open ? (
        <div className="panel mb-3 flex h-[29rem] w-80 flex-col overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between border-b border-line bg-hero-green px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <BotMessageSquare className="h-4 w-4" />
              <span className="text-xs font-semibold">Nutri Help · Ollama</span>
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

          <div className="flex items-center gap-1 border-b border-line bg-subtle px-3 py-1.5">
            {VOICE_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                  language === lang.code
                    ? 'bg-green text-white'
                    : 'text-muted hover:text-heading'
                }`}
              >
                {lang.nativeLabel}
              </button>
            ))}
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
                {m.previewUrl ? (
                  <img
                    src={m.previewUrl}
                    alt={m.attachmentName || 'Food photo'}
                    className="mb-1.5 max-h-28 rounded-lg object-cover"
                  />
                ) : m.attachmentName ? (
                  <div className="mb-1 inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px]">
                    <FileText className="h-3 w-3" />
                    <span>{m.attachmentName}</span>
                  </div>
                ) : null}

                <p className="whitespace-pre-line">{m.text}</p>

                {m.role === 'assistant' && isSpeechSynthesisSupported() ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSpeak(i, m.text, m.lang ?? language)}
                      className="inline-flex items-center gap-1 rounded border border-line bg-card px-1.5 py-0.5 text-[10px] font-medium text-heading hover:bg-subtle"
                    >
                      {speakingIdx === i ? (
                        <>
                          <VolumeX className="h-3 w-3 text-rose-500" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                    {i > 0
                      ? FAB_FOLLOW_UPS[m.lang ?? language].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={sending}
                            onClick={() => void sendQuestion(chip)}
                            className="inline-flex items-center gap-0.5 rounded-full border border-line bg-card px-2 py-0.5 text-[10px] text-muted hover:text-heading disabled:opacity-50"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>{chip}</span>
                          </button>
                        ))
                      : null}
                  </div>
                ) : null}
              </div>
            ))}
            {sending ? (
              <div className="flex items-center gap-1.5 text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Thinking...</span>
              </div>
            ) : null}
          </div>

          {attachedFile ? (
            <div className="mx-2.5 mb-1 flex items-center justify-between rounded-lg border border-line bg-subtle px-2 py-1 text-[11px]">
              <span className="truncate font-medium">
                {attachedFile.file.name}
              </span>
              <button
                type="button"
                onClick={clearAttachedFile}
                aria-label="Remove attachment"
                className="p-0.5 text-muted hover:text-heading"
              >
                <X className="h-3 w-3" />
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

          <form
            onSubmit={handleSend}
            className="flex items-center gap-1 border-t border-line p-2"
          >
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              aria-label="Open camera"
              className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-card"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach photo or file"
              className="rounded-lg border border-line bg-subtle p-1.5 text-heading hover:bg-card"
            >
              <Paperclip className="h-3.5 w-3.5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'hi' ? 'हिन्दी में पूछें...' : 'Ask Nutri...'
              }
              className="min-w-0 flex-1 rounded-lg border border-line bg-subtle px-2 py-1.5 text-xs focus:outline-none"
            />
            {isSpeechRecognitionSupported() ? (
              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label={listening ? 'Stop voice input' : 'Speak'}
                className={`rounded-lg p-1.5 ${
                  listening
                    ? 'bg-rose-600 text-white'
                    : 'border border-line bg-subtle text-heading hover:bg-card'
                }`}
              >
                {listening ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={sending || (!input.trim() && !attachedFile)}
              aria-label="Send"
              className="rounded-lg bg-green p-1.5 text-white hover:bg-green-deep disabled:opacity-50"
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

      {cameraOpen ? (
        <CameraCaptureModal
          title="Capture Food or Label"
          subtitle="Take a photo to analyze with Nutri Help"
          fileNamePrefix="nutri-help"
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
