interface Props {
  onMouseDown: (e: React.MouseEvent) => void
  isDragging: boolean
}

export default function ResizeHandle({ onMouseDown, isDragging }: Props) {
  return (
    <div
      className={`flex-shrink-0 w-1 cursor-col-resize transition-colors
        ${isDragging ? 'bg-indigo-500' : 'bg-transparent hover:bg-indigo-500/50'}
      `}
      onMouseDown={onMouseDown}
    />
  )
}
