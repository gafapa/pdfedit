import { useEffect, useRef } from 'react'
import TextBlock from './TextBlock'
import { renderPage } from '../utils/pdfParser'

const PAD = 2

export default function PDFPage({
  pdfDocument,
  pageData,
  selectedBlockId,
  onSelectBlock,
  onMoveBlock,
  onEditBlock,
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!pdfDocument || !canvasRef.current) return
    renderPage(pdfDocument, pageData.pageIndex + 1, canvasRef.current)
  }, [pdfDocument, pageData.pageIndex])

  const covers = []

  for (const block of pageData.blocks) {
    if (!block.isDirty && selectedBlockId !== block.id) continue

    const useCurrentPosition = !block.isDirty && selectedBlockId === block.id

    covers.push({
      key: `${useCurrentPosition ? 'selected' : 'dirty'}-${block.id}`,
      left: (useCurrentPosition ? block.x : block.origX) - PAD,
      top: (useCurrentPosition ? block.y : block.origY) - PAD,
      width: block.width + PAD * 2,
      height: block.height + PAD * 2,
      rotation: block.screenRotation ?? 0,
    })
  }

  return (
    <div
      className="pdf-page"
      style={{ width: pageData.viewportWidth, height: pageData.viewportHeight }}
    >
      <canvas
        ref={canvasRef}
        onMouseDown={() => onSelectBlock(null)}
      />

      {covers.map(({ key, left, top, width, height, rotation }) => (
        <div
          key={key}
          style={{
            position: 'absolute',
            left,
            top,
            width,
            height,
            background: 'white',
            pointerEvents: 'none',
            zIndex: 1,
            transform: `rotate(${rotation}deg)`,
            transformOrigin: 'top left',
          }}
        />
      ))}

      {pageData.blocks.map((block) => (
        <TextBlock
          key={block.id}
          block={block}
          isSelected={selectedBlockId === block.id}
          onSelect={onSelectBlock}
          onMove={(id, newX, newY) => onMoveBlock(pageData.pageIndex, id, newX, newY)}
          onEdit={(id, text) => onEditBlock(pageData.pageIndex, id, text)}
        />
      ))}
    </div>
  )
}
