import { useCallback, useRef, useState } from 'react'
import { api } from '../api/client'
import { UploadCloudIcon } from './icons'

interface Props {
  onUploaded: () => void
}

export function DocumentUpload({ onUploaded }: Props) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const upload = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return
      setError(null)
      setUploading(true)
      try {
        for (const file of Array.from(files)) {
          await api.uploadDocument(file)
        }
        onUploaded()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Upload failed')
      } finally {
        setUploading(false)
        if (inputRef.current) inputRef.current.value = ''
      }
    },
    [onUploaded],
  )

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void upload(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        aria-label="Upload PDF"
        className={`cursor-pointer border border-dashed px-6 py-11 text-center transition-colors duration-200 sm:px-8 ${
          dragging
            ? 'border-accent bg-accent-soft'
            : 'border-rule bg-surface hover:border-accent/50 hover:bg-accent-soft/40'
        }`}
      >
        <div className="mx-auto flex max-w-md flex-col items-center gap-3">
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-md transition-colors ${
              dragging ? 'bg-accent text-surface' : 'bg-accent-soft text-accent'
            }`}
          >
            {uploading ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <UploadCloudIcon className="h-5 w-5" />
            )}
          </span>
          <div>
            <p className="text-base font-medium text-ink">
              {uploading ? 'Uploading…' : dragging ? 'Release to add PDF' : 'Drop a PDF to index'}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Or browse — contracts, research, 10-Ks · up to 50 MB
            </p>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => void upload(e.target.files)}
        />
      </div>
      {error && (
        <p className="mt-3 border border-danger/20 bg-danger-soft px-4 py-2.5 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
