import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { streamChat } from '../api/client'
import type { Source } from '../api/types'
import { SendIcon } from './icons'
import { SourceCard } from './SourceCard'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: Source[]
  streaming?: boolean
}

interface Props {
  documentId?: string
  documentTitle?: string
  initialMessages?: ChatMessage[]
}

const SUGGESTIONS = [
  'Summarize this in five bullet points',
  'What are the key figures and dates?',
  'What risks or caveats are mentioned?',
]

export function ChatWindow({ documentId, documentTitle, initialMessages = [] }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const conversationIdRef = useRef<string | undefined>(undefined)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async (text?: string) => {
    const question = (text ?? input).trim()
    if (!question || busy) return
    setInput('')
    setBusy(true)
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: question },
      { role: 'assistant', content: '', streaming: true },
    ])

    const updateAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
      setMessages((prev) => {
        const next = [...prev]
        next[next.length - 1] = updater(next[next.length - 1])
        return next
      })
    }

    try {
      await streamChat(
        question,
        { conversationId: conversationIdRef.current, documentId },
        {
          onConversation: (id) => {
            conversationIdRef.current = id
          },
          onSources: (sources) => updateAssistant((m) => ({ ...m, sources })),
          onToken: (token) => updateAssistant((m) => ({ ...m, content: m.content + token })),
          onDone: () => updateAssistant((m) => ({ ...m, streaming: false })),
          onError: (detail) =>
            updateAssistant((m) => ({
              ...m,
              streaming: false,
              content: m.content || `Something went wrong: ${detail}`,
            })),
        },
      )
    } catch (e) {
      updateAssistant((m) => ({
        ...m,
        streaming: false,
        content: m.content || `Request failed: ${e instanceof Error ? e.message : String(e)}`,
      }))
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto py-6">
        {messages.length === 0 && (
          <div className="flex h-full flex-col justify-center gap-6 py-8">
            <div className="max-w-lg">
              <p className="font-display text-2xl font-semibold text-ink text-balance">
                Ask about{' '}
                {documentTitle ? (
                  <span className="capitalize">“{documentTitle}”</span>
                ) : (
                  'your indexed documents'
                )}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted text-pretty">
                Replies stay inside the uploaded text and cite the pages they use.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => void send(suggestion)}
                  className="border border-rule bg-surface px-3.5 py-2 text-left text-sm text-ink-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, i) =>
          message.role === 'user' ? (
            <div key={i} className="animate-message-in flex justify-end">
              <div className="max-w-[80%] bg-accent px-4 py-2.5 text-sm leading-relaxed text-surface">
                {message.content}
              </div>
            </div>
          ) : (
            <div key={i} className="animate-message-in space-y-3">
              <div className="border border-rule bg-surface px-4 py-3">
                {message.content ? (
                  <div className="prose-chat">
                    <Markdown>{message.content}</Markdown>
                  </div>
                ) : (
                  <span className="flex items-center gap-1.5 py-1" aria-label="Assistant is thinking">
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                    <span className="typing-dot" />
                  </span>
                )}
              </div>
              {message.sources && message.sources.length > 0 && (
                <div className="space-y-1.5 pl-1">
                  <p className="text-xs font-medium text-ink-faint">Cited excerpts</p>
                  {message.sources.map((source, j) => (
                    <SourceCard key={source.chunk_id} source={source} index={j} />
                  ))}
                </div>
              )}
            </div>
          ),
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void send()
        }}
        className="pb-6"
      >
        <div className="flex items-center gap-2 border border-rule bg-surface p-1.5 transition-colors focus-within:border-accent">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about the document…"
            autoFocus
            className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-ink placeholder:text-ink-faint"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="flex h-10 w-10 items-center justify-center bg-accent text-surface transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-35"
          >
            {busy ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-surface/80 border-t-transparent" />
            ) : (
              <SendIcon className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-ink-faint">
          Generated from your documents — verify before critical use.
        </p>
      </form>
    </div>
  )
}
