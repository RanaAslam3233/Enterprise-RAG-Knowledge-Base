import { useState } from 'react'
import type { Source } from '../api/types'
import { PageIcon } from './icons'

export function SourceCard({ source, index }: { source: Source; index: number }) {
  const [expanded, setExpanded] = useState(false)
  const match = Math.max(0, Math.min(1, source.score))

  return (
    <button
      onClick={() => setExpanded((v) => !v)}
      className="w-full border-l-2 border-citation bg-citation-soft/50 px-3 py-2.5 text-left transition-colors hover:bg-citation-soft"
      aria-expanded={expanded}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center bg-citation text-[11px] font-semibold text-surface">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink capitalize">
          {source.document_title}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-ink-faint">
          <PageIcon className="h-3.5 w-3.5" />
          p.{source.page_number}
        </span>
        <span className="w-8 text-right font-mono text-[11px] text-ink-faint">
          {Math.round(match * 100)}%
        </span>
      </div>
      <p
        className={`mt-1.5 pl-7 text-sm leading-relaxed text-ink-muted ${
          expanded ? '' : 'line-clamp-2'
        }`}
      >
        {source.text}
      </p>
    </button>
  )
}
