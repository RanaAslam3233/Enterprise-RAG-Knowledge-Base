import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Document } from '../api/types'
import { ChatWindow } from '../components/ChatWindow'
import { ArrowLeftIcon, FileTextIcon } from '../components/icons'

export function Chat() {
  const { documentId } = useParams<{ documentId: string }>()
  const [document, setDocument] = useState<Document | null>(null)

  useEffect(() => {
    if (documentId) void api.getDocument(documentId).then(setDocument)
    else setDocument(null)
  }, [documentId])

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col px-5 sm:px-8">
      <header className="flex items-center gap-3 border-b border-rule-soft py-4">
        <Link
          to="/"
          className="flex h-9 w-9 items-center justify-center border border-rule bg-surface text-ink-muted transition-colors hover:border-accent hover:text-accent"
          aria-label="Back to library"
        >
          <ArrowLeftIcon className="h-4.5 w-4.5" />
        </Link>
        <div className="flex h-9 w-9 items-center justify-center border border-rule bg-accent-soft text-accent">
          <FileTextIcon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display truncate text-lg font-semibold capitalize text-ink">
            {documentId ? (document?.title ?? '…') : 'All documents'}
          </h1>
          <p className="text-sm text-ink-faint">
            {document?.page_count != null
              ? `${document.page_count} pages · ${document.chunk_count} chunks indexed`
              : 'Answers cite the pages they come from'}
          </p>
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <ChatWindow
          key={documentId ?? 'all'}
          documentId={documentId}
          documentTitle={document?.title}
        />
      </div>
    </div>
  )
}
