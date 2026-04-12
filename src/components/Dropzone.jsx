import { useState, useCallback } from 'react'

export default function Dropzone({ onFileLoaded }) {
  const [dragging, setDragging] = useState(false)

  const process = useCallback(async (file) => {
    const isPdf = file && (
      file.type === 'application/pdf' ||
      /\.pdf$/i.test(file.name ?? '')
    )

    if (!isPdf) {
      alert('Please select a PDF file.')
      return
    }

    const buffer = await file.arrayBuffer()
    onFileLoaded(buffer, file.name)
  }, [onFileLoaded])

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
        <svg
          width="56"
          height="56"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="18" x2="12" y2="12" />
          <polyline points="9 15 12 12 15 15" />
        </svg>
        <h2>Drop your PDF here</h2>
        <p>or click to choose a file</p>
        <label className="file-btn">
          Select PDF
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
