import { useEffect, useRef } from 'react'
import TextBlock from './TextBlock'
import { renderPage } from '../utils/pdfParser'

// Extra pixels of coverage around each white cover div,
// so minor font-metric differences between canvas and CSS don't leak through.
const PAD = 2

export default function PDFPage({
  pdfDocument, pageData, selectedBlockId,
  onSelectBlock, onMoveBlock, onEditBlock,
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!pdfDocument || !canvasRef.current) return
    renderPage(pdfDocument, pageData.pageIndex + 1, canvasRef.current)
  }, [pdfDocument, pageData.pageIndex])

  // Build the list of white cover rects to draw over the canvas.
  //
  // We need a cover when:
  //   (a) Block is dirty → canvas still shows the *original* text at origX/origY.
  //       A cover div there hides it both for non-moved (origX===x) and moved blocks.
  //   (b) Block is currently selected (and not yet dirty) → user is mid-edit;
  //       the CSS white background on .editing may not perfectly align with the
  //       canvas text due to CSS vs PDF font metric differences, so add a cover here too.
  const covers = []

  for (const b of pageData.blocks) {
    if (b.isDirty) {
      // Cover the original canvas position for any block that has been edited or moved.
      // For non-moved blocks origX===x, so this also covers the current position.
      covers.push({
        key:  `dirty-${b.id}`,
        left: b.origX - PAD,
        top:  b.origY - PAD,
        w:    b.width  + PAD * 2,
        h:    b.height + PAD * 2,
      })
    }
  }

  return (
    <div
      className="pdf-page"
      style={{ width: pageData.viewportWidth, height: pageData.viewportHeight }}
    >
      {/* Static PDF rendering */}
      <canvas
        ref={canvasRef}
        onMouseDown={() => onSelectBlock(null)}
      />

      {/* White cover divs — hide stale canvas text */}
      {covers.map(({ key, left, top, w, h }) => (
        <div
          key={key}
          style={{
            position:      'absolute',
            left,
            top,
            width:         w,
            height:        h,
            background:    'white',
            pointerEvents: 'none',
            zIndex:        1,
          }}
        />
      ))}

      {/* Draggable / editable text overlays */}
      {pageData.blocks.map((block) => (
        <TextBlock
          key={block.id}
          block={block}
          isSelected={selectedBlockId === block.id}
          onSelect={onSelectBlock}
          onMove={(id, newX, newY) => onMoveBlock(pageData.pageIndex, id, newX, newY)}
          onEdit={(id, text)       => onEditBlock(pageData.pageIndex, id, text)}
        />
      ))}
    </div>
  )
}
