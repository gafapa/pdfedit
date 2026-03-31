import { useRef, useState, useEffect, useCallback } from 'react'

export default function TextBlock({ block, isSelected, onSelect, onMove, onEdit }) {
  const [editing,   setEditing]   = useState(false)
  const [editValue, setEditValue] = useState(block.text)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!editing) setEditValue(block.text)
  }, [block.text, editing])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  const commit = useCallback(() => {
    setEditing(false)
    if (editValue !== block.text) onEdit(block.id, editValue)
  }, [editValue, block.text, block.id, onEdit])

  const handleMouseDown = useCallback((e) => {
    if (editing) return
    e.preventDefault()
    e.stopPropagation()
    onSelect(block.id)

    const startX = e.clientX
    const startY = e.clientY
    const origX  = block.x
    const origY  = block.y
    let moved = false

    const onMouseMove = (e) => {
      const dx = e.clientX - startX
      const dy = e.clientY - startY
      if (!moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) moved = true
      if (moved) onMove(block.id, origX + dx, origY + dy)
    }
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup',   onMouseUp)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup',   onMouseUp)
  }, [editing, block, onSelect, onMove])

  const handleDoubleClick = useCallback((e) => {
    e.stopPropagation()
    setEditing(true)
    setEditValue(block.text)
  }, [block.text])

  const fi = block.fontInfo ?? { bold: false, italic: false, family: 'sans', cssFamily: 'sans-serif' }

  // CSS color from extracted PDF color ([r,g,b] in 0-1)
  const [r, g, b] = block.pdfColor ?? [0, 0, 0]
  const cssColor = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`

  const fontStyle = {
    fontFamily: fi.cssFamily,
    fontWeight: fi.bold   ? 'bold'   : 'normal',
    fontStyle:  fi.italic ? 'italic' : 'normal',
    fontSize:   block.pdfFontSize * 1.5,
    lineHeight: 1.2,
  }

  const classes = [
    'text-block',
    isSelected ? 'selected' : '',
    editing    ? 'editing'  : '',
    // 'dirty' drives the white-background style when the block has been changed
    block.isDirty && !editing ? 'dirty' : '',
  ].filter(Boolean).join(' ')

  return (
    <div
      className={classes}
      style={{
        left:       block.x,
        top:        block.y,
        width:      block.width,
        minHeight:  block.height,
        cursor:     editing ? 'text' : 'move',
        userSelect: editing ? 'text' : 'none',
        zIndex:     isSelected || editing ? 20 : 2,
        ...fontStyle,
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      title={`Fuente: ${fi.rawName || '?'}  |  doble clic = editar · arrastrar = mover`}
    >
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter')  { e.preventDefault(); commit() }
            if (e.key === 'Escape') { setEditValue(block.text); setEditing(false) }
          }}
          style={{
            fontSize:   'inherit',
            fontFamily: 'inherit',
            fontWeight: 'inherit',
            fontStyle:  'inherit',
            color:      cssColor,
          }}
        />
      ) : (
        /*
          ghost-text is transparent for untouched blocks → the canvas text shows through
          and looks perfect (real embedded font).
          For dirty blocks the cover div already hides the old canvas text, so we show
          the updated text in the correct color.
        */
        <span
          className="ghost-text"
          style={block.isDirty ? { color: cssColor } : {}}
        >
          {block.text}
        </span>
      )}
    </div>
  )
}
