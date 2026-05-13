import { useEffect, useRef } from 'react'
import ImageBlock from './ImageBlock'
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

    const task = renderPage(pdfDocument, pageData.pageIndex + 1, canvasRef.current)
    task.promise.catch((err) => {
      console.error('Could not render PDF page.', err)
    })

    return () => task.cancel()
  }, [pdfDocument, pageData.pageIndex])

  const covers = []

  for (const block of pageData.blocks) {
    if (!block.isDirty) continue

    covers.push({
      key: `dirty-${block.id}`,
      left: block.origX - PAD,
      top: block.origY - PAD,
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
        block.type === 'image'
          ? (
              <ImageBlock
                key={block.id}
                block={block}
                isSelected={selectedBlockId === block.id}
                onSelect={onSelectBlock}
                onMove={(id, newX, newY) => onMoveBlock(pageData.pageIndex, id, newX, newY)}
              />
            )
          : (
              <TextBlock
                key={block.id}
                block={block}
                isSelected={selectedBlockId === block.id}
                onSelect={onSelectBlock}
                onMove={(id, newX, newY) => onMoveBlock(pageData.pageIndex, id, newX, newY)}
                onEdit={(id, text) => onEditBlock(pageData.pageIndex, id, text)}
              />
            )
      ))}
    </div>
  )
}
