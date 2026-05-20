import { useEffect, useRef, useCallback, useState, forwardRef, useImperativeHandle } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { useProjectStore } from '@/stores/projectStore'
import { saveChapter } from '@/services/db'

export interface EditorRef {
  getSelection: () => { text: string; from: number; to: number } | null
  replaceSelection: (from: number, to: number, text: string) => void
  appendText: (text: string) => void
}

const WritingEditor = forwardRef<EditorRef>(function WritingEditor(_props, ref) {
  const { currentChapter, aiAppendText, updateChapterContent } = useProjectStore()
  const saveTimer = useRef<ReturnType<typeof setTimeout>>()
  const [saving, setSaving] = useState(false)
  const [wordCount, setWordCount] = useState(0)
  const prevAppendRef = useRef('')

  const handleSave = useCallback(async (content: string) => {
    if (!currentChapter) return
    setSaving(true)
    updateChapterContent(currentChapter.id, content)
    const updated = { ...currentChapter, content, updatedAt: Date.now() }
    await saveChapter(updated)
    setSaving(false)
  }, [currentChapter, updateChapterContent])

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: '开始构思你的故事...' }),
    ],
    content: currentChapter?.content || '',
    editorProps: {
      attributes: {
        class: 'tiptap prose prose-invert max-w-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const content = ed.getHTML()
      const text = ed.getText()
      setWordCount(text.replace(/\s/g, '').length)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        handleSave(content)
      }, 400)
    },
  })

  // Expose editor actions via ref
  useImperativeHandle(ref, () => ({
    getSelection: () => {
      if (!editor) return null
      const { from, to, empty } = editor.state.selection
      if (empty) return null
      const text = editor.state.doc.textBetween(from, to)
      return { text, from, to }
    },
    replaceSelection: (from, to, text) => {
      if (!editor) return
      editor.chain().focus().deleteRange({ from, to }).insertContentAt(from, text).run()
      // Trigger save after replacement
      const content = editor.getHTML()
      handleSave(content)
    },
    appendText: (text) => {
      if (!editor) return
      editor.commands.insertContent(text)
    },
  }), [editor, handleSave])

  // Handle AI text append via store (keep backward compat)
  useEffect(() => {
    if (editor && aiAppendText && aiAppendText !== prevAppendRef.current) {
      prevAppendRef.current = aiAppendText
      editor.commands.insertContent(aiAppendText)
    }
  }, [editor, aiAppendText])

  // Update editor content when switching chapters
  useEffect(() => {
    if (editor && currentChapter) {
      const currentContent = editor.getHTML()
      if (currentContent !== currentChapter.content) {
        prevAppendRef.current = ''
        editor.commands.setContent(currentChapter.content || '')
        const text = (currentChapter.content || '').replace(/<[^>]*>/g, '').replace(/\s/g, '')
        setWordCount(text.length)
      }
    }
  }, [currentChapter?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Save on unmount
  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
      if (editor) {
        const content = editor.getHTML()
        handleSave(content)
      }
    }
  }, [editor, handleSave])

  if (!currentChapter) return null

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-6 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-base font-medium text-[var(--text-primary)]">
            {currentChapter.title}
          </h1>
          {currentChapter.status === 'draft' && (
            <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-900/40 text-yellow-400">
              草稿
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
          <span>字数: {wordCount}</span>
          {saving ? (
            <span className="text-[var(--accent)]">保存中...</span>
          ) : (
            <span>已自动保存</span>
          )}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
})

export default WritingEditor
