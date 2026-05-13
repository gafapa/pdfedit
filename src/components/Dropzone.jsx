import { useState, useCallback } from 'react'
import BrandIcon from './BrandIcon'

export const MAX_PDF_SIZE_BYTES = 50 * 1024 * 1024

export default function Dropzone({ messages, onFileLoaded, onError }) {
  const [dragging, setDragging] = useState(false)

  const process = useCallback(async (file) => {
    if (!file) return

    const isPdf = file && (
      file.type === 'application/pdf' ||
      /\.pdf$/i.test(file.name ?? '')
    )

    if (!isPdf) {
      onError(messages.selectPdfError)
      return
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      onError(messages.oversizedPdfError)
      return
    }

    try {
      const buffer = await file.arrayBuffer()
      onFileLoaded(buffer, file.name)
    } catch (err) {
      console.error('Could not read selected PDF.', err)
      onError(messages.readPdfError)
    }
  }, [messages, onError, onFileLoaded])

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length > 0) process(e.dataTransfer.files[0])
  }, [process])

  return (
    <div
      className={`dropzone${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="dropzone-inner">
        <BrandIcon className="dropzone-icon" label={messages.brandIconLabel} size={62} />
        <h2>{messages.dropTitle}</h2>
        <p>{messages.dropSubtitle}</p>
        <p className="dropzone-limit">{messages.fileSizeLimit}</p>
        <label className="file-btn">
          {messages.selectPdf}
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => process(e.target.files[0])}
            hidden
          />
        </label>
      </div>
    </div>
  )
}
