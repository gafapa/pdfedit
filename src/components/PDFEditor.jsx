import { useState, useCallback } from 'react'
import PDFPage from './PDFPage'
import { exportPDF } from '../utils/pdfExporter'
import { SCALE } from '../utils/pdfParser'

export default function PDFEditor({ pdfData, onClose }) {
  const [currentPage, setCurrentPage] = useState(0)
  const [selectedBlockId, setSelectedBlockId] = useState(null)
  const [pages, setPages] = useState(pdfData.pages)
  const [exporting, setExporting] = useState(false)

  // Update block fields and mark as dirty
  const patchBlock = useCallback((pageIndex, blockId, patch) => {
    setPages((prev) =>
      prev.map((page, i) =>
        i !== pageIndex ? page : {
          ...page,
          blocks: page.blocks.map((b) =>
            b.id !== blockId ? b : { ...b, ...patch, isDirty: true }
          ),
        }
      )
    )
  }, [])

  const handleMoveBlock = useCallback((pageIndex, blockId, newX, newY) => {
    setPages((prev) => {
      const block = prev[pageIndex]?.blocks.find((b) => b.id === blockId)
      if (!block) return prev
      const dx = newX - block.x
      const dy = newY - block.y
      return prev.map((page, i) =>
        i !== pageIndex ? page : {
          ...page,
          blocks: page.blocks.map((b) =>
            b.id !== blockId ? b : {
              ...b,
              x: newX,
              y: newY,
              // Update PDF baseline coords: x grows right, y grows up (inverted vs screen)
              pdfX: b.pdfX + dx / SCALE,
              pdfY: b.pdfY - dy / SCALE,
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

  const handleExport = async () => {
    setExporting(true)
    try {
      const pdfBytes = await exportPDF(pdfData.originalBytes, pages)
      const blob = new Blob([pdfBytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = pdfData.fileName.replace(/\.pdf$/i, '_editado.pdf')
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
      alert('Error al exportar. Algunos PDFs protegidos no se pueden modificar.')
    } finally {
      setExporting(false)
    }
  }

  const numPages = pages.length
  const dirtyCount = pages.reduce((n, p) => n + p.blocks.filter((b) => b.isDirty).length, 0)

  return (
    <div className="editor-layout">
      <header className="toolbar">
        <div className="toolbar-left">
          <button className="btn btn-ghost" onClick={onClose}>← Nuevo PDF</button>
          <span className="filename" title={pdfData.fileName}>{pdfData.fileName}</span>
          {dirtyCount > 0 && (
            <span className="dirty-badge">
              {dirtyCount} cambio{dirtyCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="toolbar-center">
          <button
            className="btn btn-ghost"
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            disabled={currentPage === 0}
          >‹</button>
          <span className="page-info">Página {currentPage + 1} / {numPages}</span>
          <button
            className="btn btn-ghost"
            onClick={() => setCurrentPage((p) => Math.min(numPages - 1, p + 1))}
            disabled={currentPage === numPages - 1}
          >›</button>
        </div>

        <div className="toolbar-right">
          <span className="hint">Doble clic = editar · Arrastrar = mover</span>
          <button
            className="btn btn-primary"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? 'Exportando…' : '↓ Descargar PDF'}
          </button>
        </div>
      </header>

      <main
        className="editor-main"
        onMouseDown={() => setSelectedBlockId(null)}
      >
        <div
          className="page-wrapper"
          onMouseDown={(e) => e.stopPropagation()}
        >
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
