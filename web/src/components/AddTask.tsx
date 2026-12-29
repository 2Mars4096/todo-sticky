import { ui } from '../interfaceLocale'
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ParagraphInput } from './ParagraphInput'
import { ScreenshotTask } from './ScreenshotTask'
import { Ideas, type IdeasProps } from './Ideas'

interface Props {
  ideas?: IdeasProps | null
  screenshot?: { context: string; ready: boolean }
  onAdd: (text: string) => void
  prominent?: boolean
  autoFocus?: boolean
  disabled?: boolean
}

export function AddTask({
  onAdd,
  ideas,
  prominent = false,
  autoFocus = false,
  disabled = false,
  screenshot,
}: Props) {
  const [text, setText] = useState('')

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
      <ParagraphInput {...captureProps}
        id="quick-add-task"
        aria-label={ui("New task")}
        placeholder={ui("What needs doing?")}
        value={text}
        onChange={e => setText(e.target.value)}
        disabled={disabled}
        autoFocus={autoFocus && !disabled}
        onKeyDown={event => {
          if (!isComposing(event) && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault(); handleSubmit()
          }
        }}
      />
      {ideas && <Ideas key={ideas.scope} {...ideas} disabled={disabled}
        draft={text} clearDraft={saved => setText(current => current.trim() === saved ? '' : current)} />}
      {captureButton}
      <button type="submit" disabled={!canAdd} aria-label={ui("Add task")} title={ui("Add task")}>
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
