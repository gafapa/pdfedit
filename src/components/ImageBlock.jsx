import { useCallback, useEffect, useRef } from 'react'

export default function ImageBlock({ block, isSelected, onSelect, onMove }) {
  const dragCleanupRef = useRef(null)

  useEffect(() => {
    return () => dragCleanupRef.current?.()
  }, [])

  const handleMouseDown = useCallback((e) => {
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
  }, [block, onMove, onSelect])

  return (
    <div
      className={[
        'image-block',
        isSelected ? 'selected' : '',
        block.isDirty ? 'dirty' : '',
      ].filter(Boolean).join(' ')}
      style={{
        left: block.x,
        top: block.y,
        width: block.width,
        height: block.height,
        zIndex: isSelected || block.isDirty ? 18 : 3,
        transform: `rotate(${block.screenRotation ?? 0}deg)`,
        transformOrigin: 'top left',
      }}
      onMouseDown={handleMouseDown}
      title="Drag to move image"
    >
      <img src={block.imageDataUrl} alt="" draggable="false" />
    </div>
  )
}
