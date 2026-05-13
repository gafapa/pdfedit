import { useState, useCallback, useEffect } from 'react'
import PDFPage from './PDFPage'
import { exportPDF } from '../utils/pdfExporter'
import { SCALE } from '../utils/pdfParser'

export default function PDFEditor({ pdfData, messages, onClose }) {
  const [currentPage, setCurrentPage] = useState(0)
  const [selectedBlockId, setSelectedBlockId] = useState(null)
  const [pages, setPages] = useState(pdfData.pages)
  const [exporting, setExporting] = useState(false)

  const patchBlock = useCallback((pageIndex, blockId, patch) => {
    setPages((prev) =>
      prev.map((page, i) =>
        i !== pageIndex
          ? page
          : {
              ...page,
              blocks: page.blocks.map((block) =>
                block.id !== blockId ? block : { ...block, ...patch, isDirty: true }
              ),
            }
      )
    )
  }, [])

  const handleMoveBlock = useCallback((pageIndex, blockId, newX, newY) => {
    setPages((prev) => {
      const block = prev[pageIndex]?.blocks.find((entry) => entry.id === blockId)
      if (!block) return prev

      const dx = newX - block.x
      const dy = newY - block.y

      return prev.map((page, i) =>
        i !== pageIndex
          ? page
          : {
              ...page,
              blocks: page.blocks.map((entry) =>
                entry.id !== blockId
                  ? entry
                  : {
                      ...entry,
                      x: newX,
                      y: newY,
                      pdfX: entry.pdfX + dx / SCALE,
                      pdfY: entry.pdfY - dy / SCALE,
                      isDirty: true,
                    }
              ),
            }
      )
    })
  }, [])

  const handleEditBlock = useCallback((pageIndex, blockId, newText) => {
    patchBlock(pageIndex, blockId, { text: newText })
  }, [patchBlock])

  const handleExport = useCallback(async () => {
    setExporting(true)

    try {
      const pdfBytes = await exportPDF(pdfData.originalBytes, pages)
      const blob = new Blob([pdfBytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = pdfData.fileName.replace(/\.pdf$/i, `_${messages.editedSuffix}.pdf`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
      const msg = err?.message?.toLowerCase() ?? ''
      if (msg.includes('encrypt') || msg.includes('password')) {
        alert(messages.exportPasswordError)
      } else {
        alert(messages.exportUnknownError(err?.message ?? 'unknown error'))
      }
    } finally {
      setExporting(false)
    }
  }, [messages, pdfData, pages])

  const numPages = pages.length
  const dirtyCount = pages.reduce((count, page) => count + page.blocks.filter((block) => block.isDirty).length, 0)

  // Keyboard shortcuts: Ctrl/Cmd+S exports, ArrowLeft/Right navigates pages.
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key === 's') {
        e.preventDefault()
        if (!exporting) handleExport()
      } else if (!e.target.closest('input, textarea')) {
        if (e.key === 'ArrowLeft') setCurrentPage((p) => Math.max(0, p - 1))
        if (e.key === 'ArrowRight') setCurrentPage((p) => Math.min(numPages - 1, p + 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [exporting, numPages, handleExport])

  return (
    <div className="editor-layout">
      <header className="toolbar">
        <div className="toolbar-left">
          <button className="btn btn-ghost" onClick={onClose}>{messages.backToUpload}</button>
          <span className="filename" title={pdfData.fileName}>{pdfData.fileName}</span>
          {dirtyCount > 0 && (
            <span className="dirty-badge">
              {messages.dirtyCount(dirtyCount)}
            </span>
          )}
        </div>

        <div className="toolbar-center">
          <button
            className="btn btn-ghost"
            onClick={() => setCurrentPage((page) => Math.max(0, page - 1))}
            disabled={currentPage === 0}
          >
            {messages.previous}
          </button>
          <span className="page-info">{messages.pageStatus(currentPage + 1, pages.length)}</span>
          <button
            className="btn btn-ghost"
            onClick={() => setCurrentPage((page) => Math.min(pages.length - 1, page + 1))}
            disabled={currentPage === pages.length - 1}
          >
            {messages.next}
          </button>
        </div>

        <div className="toolbar-right">
          <span className="hint">{messages.editorHint}</span>
          <button
            className="btn btn-primary"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? messages.exporting : messages.downloadPdf}
          </button>
        </div>
      </header>

      <main className="editor-main" onMouseDown={() => setSelectedBlockId(null)}>
        <div className="page-wrapper" onMouseDown={(e) => e.stopPropagation()}>
          <PDFPage
            pdfDocument={pdfData.pdfDocument}
            pageData={pages[currentPage]}
            selectedBlockId={selectedBlockId}
            onSelectBlock={setSelectedBlockId}
            onMoveBlock={handleMoveBlock}
            onEditBlock={handleEditBlock}
          />
        </div>
      </main>
    </div>
  )
}
