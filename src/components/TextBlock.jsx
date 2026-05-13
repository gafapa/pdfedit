import { useRef, useState, useEffect, useCallback } from 'react'
import { SCALE } from '../utils/pdfParser'

function normalizeColorComponent(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return 0
  return Math.max(0, Math.min(1, numeric > 1 ? numeric / 255 : numeric))
}

function toCssRgb(color) {
  const [r, g, b] = color.map(normalizeColorComponent)
  return {
    cssColor: `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`,
    luminance: r * 0.2126 + g * 0.7152 + b * 0.0722,
  }
}

export default function TextBlock({ block, isSelected, onSelect, onMove, onEdit }) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(block.text)
  const inputRef = useRef(null)
  const dragCleanupRef = useRef(null)

  useEffect(() => {
    return () => dragCleanupRef.current?.()
  }, [])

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
    const originX = block.x
    const originY = block.y
    let moved = false

    const onMouseMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX
      const dy = moveEvent.clientY - startY

      if (!moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) moved = true
      if (moved) onMove(block.id, originX + dx, originY + dy)
    }

    const cleanup = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      dragCleanupRef.current = null
    }

    const onMouseUp = () => cleanup()

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    dragCleanupRef.current = cleanup
  }, [editing, block, onSelect, onMove])

  const handleDoubleClick = useCallback((e) => {
    e.stopPropagation()
    setEditing(true)
    setEditValue(block.text)
  }, [block.text])

  const fontInfo = block.fontInfo ?? {
    bold: false,
    italic: false,
    family: 'sans',
    cssFamily: 'sans-serif',
  }

  const { cssColor, luminance } = toCssRgb(block.pdfColor ?? [0, 0, 0])
  const textShouldBeVisible = block.isDirty || isSelected
  const visibleTextColor = block.isDirty && luminance > 0.92 ? '#111827' : cssColor

  const classes = [
    'text-block',
    isSelected ? 'selected' : '',
    editing ? 'editing' : '',
    block.isDirty && !editing ? 'dirty' : '',
  ].filter(Boolean).join(' ')

  return (
    <div
      className={classes}
      style={{
        left: block.x,
        top: block.y,
        width: block.width,
        minHeight: block.height,
        cursor: editing ? 'text' : 'move',
        userSelect: editing ? 'text' : 'none',
        zIndex: isSelected || editing ? 20 : 2,
        transform: `rotate(${block.screenRotation ?? 0}deg)`,
        transformOrigin: 'top left',
        fontFamily: fontInfo.cssFamily,
        fontWeight: fontInfo.bold ? 'bold' : 'normal',
        fontStyle: fontInfo.italic ? 'italic' : 'normal',
        fontSize: block.pdfFontSize * SCALE,
        lineHeight: 1.2,
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
      title={`Font: ${fontInfo.rawName || '?'} | double-click to edit | drag to move`}
    >
      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }

            if (e.key === 'Escape') {
              setEditValue(block.text)
              setEditing(false)
            }
          }}
          style={{
            fontSize: 'inherit',
            fontFamily: 'inherit',
            fontWeight: 'inherit',
            fontStyle: 'inherit',
            color: luminance > 0.92 ? '#111827' : cssColor,
          }}
        />
      ) : (
        <span
          className="ghost-text"
          style={textShouldBeVisible ? { color: visibleTextColor } : {}}
        >
          {block.text}
        </span>
      )}
    </div>
  )
}
