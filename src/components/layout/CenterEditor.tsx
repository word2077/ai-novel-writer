import { forwardRef } from 'react'
import WritingEditor, { type EditorRef } from '@/components/editor/WritingEditor'

const CenterEditor = forwardRef<EditorRef>(function CenterEditor(_props, ref) {
  return <WritingEditor ref={ref} />
})

export default CenterEditor
