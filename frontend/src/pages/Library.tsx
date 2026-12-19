import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Document } from '../api/types'
import { DocumentList } from '../components/DocumentList'
import { DocumentUpload } from '../components/DocumentUpload'

const POLL_INTERVAL_MS = 2500

export function Library() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(() => {
    void api
      .listDocuments()
      .then(setDocuments)
      .finally(() => setLoaded(true))
  }, [])

  useEffect(refresh, [refresh])

  const hasActive = documents.some((d) => d.status === 'pending' || d.status === 'processing')
  useEffect(() => {
    if (!hasActive) return
    const timer = setInterval(refresh, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [hasActive, refresh])

  const readyCount = documents.filter((d) => d.status === 'ready').length

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <section className="animate-arrive space-y-5">
        <p className="font-display text-4xl leading-none font-semibold tracking-tight text-ink sm:text-5xl">
          DocuMind
        </p>
        <p className="max-w-xl text-lg leading-relaxed text-ink-muted text-pretty">
          Index contracts, research papers, and filings — then ask questions answered only from the
          text, with citations down to the page.
        </p>
      </section>

      <section className="mt-10">
        <DocumentUpload onUploaded={refresh} />
      </section>

      <section className="mt-12">
        <div className="mb-4 flex items-end justify-between gap-4 border-b border-rule pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Documents</h2>
            {loaded && (
              <p className="mt-0.5 text-sm text-ink-faint">
                {documents.length === 0
                  ? 'Nothing indexed yet'
                  : `${documents.length} file${documents.length === 1 ? '' : 's'}${
                      readyCount ? ` · ${readyCount} ready` : ''
                    }`}
              </p>
            )}
          </div>
          {readyCount > 1 && (
            <Link
              to="/chat"
              className="shrink-0 text-sm font-medium text-accent underline-offset-4 hover:underline"
            >
              Ask across all
            </Link>
          )}
        </div>
        {loaded && <DocumentList documents={documents} onChanged={refresh} />}
      </section>
    </div>
  )
}
