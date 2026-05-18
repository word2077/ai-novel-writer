import { useState, useEffect, useCallback } from 'react'

interface UseResizableOptions {
  initial: number
  min: number
  max: number
}

export function useResizable(
  side: 'left' | 'right',
  storageKey: string,
  options: UseResizableOptions = { initial: 240, min: 180, max: 500 }
) {
  const [width, setWidth] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const val = parseInt(saved)
        if (val >= options.min && val <= options.max) return val
      }
    } catch { /* ignore */ }
    return options.initial
  })
  const [isDragging, setIsDragging] = useState(false)

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      let newWidth: number
      if (side === 'left') {
        newWidth = e.clientX
      } else {
        newWidth = window.innerWidth - e.clientX
      }
      newWidth = Math.max(options.min, Math.min(options.max, newWidth))
      setWidth(newWidth)
    }

    const handleMouseUp = () => {
      setIsDragging(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
  }, [isDragging, side, options.min, options.max])

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(width))
    } catch { /* ignore */ }
  }, [width, storageKey])

  return { width, isDragging, onMouseDown }
}
