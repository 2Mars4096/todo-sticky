import { ui } from '../interfaceLocale'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ParagraphInput } from './ParagraphInput'
import { ScreenshotTask } from './ScreenshotTask'

interface Props {
  kind?: 'task' | 'project' | 'routine'
  before?: ReactNode
  screenshot?: { context: string; ready: boolean }
  onAdd: (text: string) => void
  prominent?: boolean
  autoFocus?: boolean
  disabled?: boolean
}

export function AddTask({
  onAdd,
  kind = 'task',
  before,
  prominent = false,
  autoFocus = false,
  disabled = false,
  screenshot,
}: Props) {
  const [drafts, setDrafts] = useState({ task: '', project: '', routine: '' })
  const text = drafts[kind]
  const setText = (value: string) => setDrafts(prev => ({...prev, [kind]: value}))
  const label = kind === 'project' ? ui("Add project") : kind === 'routine' ? ui("Add a routine") : ui("New task")
  const action = kind === 'task' ? ui("Add task") : label

  const field = useRef<HTMLTextAreaElement>(null)
  const [composing, setComposing] = useState(false)
  const canAdd = !disabled && !composing && Boolean(text.trim())
  const captureProps = {
    ref: field,
    onCompositionStart: () => setComposing(true),
    onCompositionEnd: () => setComposing(false),
  }
  const isComposing = (event: KeyboardEvent<HTMLTextAreaElement>) =>
    composing || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229

  const handleSubmit = () => {
    const trimmed = text.trim()
    if (canAdd && trimmed) {
      onAdd(trimmed)
      setText('')
      field.current?.focus({preventScroll: true})
    }
  }

  const composer = (captureButton?: ReactNode) => (
    <form
      className="add-task-row"
      onSubmit={event => {
        event.preventDefault()
        handleSubmit()
      }}
    >
      {before}
      <ParagraphInput {...captureProps}
        id={kind === 'task' ? "quick-add-task" : "quick-add-goal"}
        aria-label={label}
        placeholder={kind === 'task' ? ui("What needs doing?") : label}
        value={text}
        onChange={e => setText(e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus && !disabled}
        onKeyDown={event => {
          if (isComposing(event)) return
          if (kind !== 'task' && event.key === 'Escape') {
            event.stopPropagation()
            setText('')
            event.currentTarget.blur()
          }
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey || (kind !== 'task' && !event.shiftKey))) {
            event.preventDefault(); handleSubmit()
          }
        }}
      />
      {captureButton}
      <button type="submit" disabled={!canAdd} aria-label={action} title={action}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
      </button>
    </form>
  )
  return <div className={`add-task ${prominent ? 'prominent' : ''}`}>
    {screenshot ? <ScreenshotTask key={screenshot.context} disabled={disabled || !screenshot.ready}
      composer={composer} /> : composer()}
  </div>
}
