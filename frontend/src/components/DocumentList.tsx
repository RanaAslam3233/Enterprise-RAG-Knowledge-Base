import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Document, DocumentStatus } from '../api/types'
import { AlertIcon, ChatBubbleIcon, CircleCheckIcon, FileTextIcon, TrashIcon } from './icons'

const STATUS_CONFIG: Record<
  DocumentStatus,
  { className: string; label: string; pulse?: boolean }
> = {
  pending: { className: 'bg-warn-soft text-warn', label: 'Queued', pulse: true },
  processing: { className: 'bg-info-soft text-info', label: 'Indexing', pulse: true },
  ready: { className: 'bg-accent-soft text-accent', label: 'Ready' },
  failed: { className: 'bg-danger-soft text-danger', label: 'Failed' },
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const config = STATUS_CONFIG[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 px-2 py-0.5 text-xs font-medium ${config.className}`}
    >
      {config.pulse && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {status === 'ready' && <CircleCheckIcon className="h-3.5 w-3.5" strokeWidth={2.2} />}
      {status === 'failed' && <AlertIcon className="h-3.5 w-3.5" strokeWidth={2.2} />}
      {config.label}
    </span>
  )
}

interface Props {
  documents: Document[]
  onChanged: () => void
}

export function DocumentList({ documents, onChanged }: Props) {
  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-start gap-2 py-10 text-ink-muted">
        <FileTextIcon className="h-8 w-8 text-rule" />
        <p className="font-medium text-ink">No documents yet</p>
        <p className="max-w-sm text-sm text-pretty">
          Drop a PDF above to start building the knowledge base.
        </p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-rule-soft border-b border-rule-soft">
      {documents.map((doc) => (
        <li key={doc.id} className="group flex items-center gap-4 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-rule bg-surface text-accent">
            <FileTextIcon className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-medium text-ink capitalize">{doc.title}</p>
              <StatusBadge status={doc.status} />
            </div>
            <p className="mt-0.5 truncate text-sm text-ink-faint">
              {doc.filename}
              {doc.page_count != null && <> · {doc.page_count} pages</>}
              {doc.chunk_count != null && <> · {doc.chunk_count} chunks</>}
            </p>
            {doc.status === 'failed' && doc.error && (
              <p className="mt-1 truncate text-sm text-danger">{doc.error}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {doc.status === 'ready' && (
              <Link
                to={`/chat/${doc.id}`}
                className="inline-flex items-center gap-1.5 bg-accent px-3.5 py-2 text-sm font-medium text-surface transition-colors hover:bg-accent-hover"
              >
                <ChatBubbleIcon className="h-4 w-4" />
                Ask
              </Link>
            )}
            <button
              onClick={() => {
                void api.deleteDocument(doc.id).then(onChanged)
              }}
              className="p-2 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 hover:bg-danger-soft hover:text-danger focus:opacity-100"
              title="Delete document"
              aria-label={`Delete ${doc.title}`}
            >
              <TrashIcon className="h-4.5 w-4.5" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
