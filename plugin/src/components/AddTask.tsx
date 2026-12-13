import { ui } from '../interfaceLocale'
import { useState } from 'react'
import { ParagraphInput } from './ParagraphInput'

interface Props {
  onAdd: (text: string) => void
  prominent?: boolean
  autoFocus?: boolean
  disabled?: boolean
}

export function AddTask({
  onAdd,
  prominent = false,
  autoFocus = false,
  disabled = false,
}: Props) {
  const [text, setText] = useState('')

  const handleSubmit = () => {
    const trimmed = text.trim()
    if (trimmed && !disabled) {
      onAdd(trimmed)
      setText('')
    }
  }

  return (
    <form
      className={`add-task ${prominent ? 'prominent' : ''}`}
      onSubmit={event => {
        event.preventDefault()
        handleSubmit()
      }}
    >
      <div className="add-task-row">
        <ParagraphInput
          id="quick-add-task"
          aria-label={ui("New task")}
          placeholder={ui("What needs doing?")}
          value={text}
          onChange={e => setText(e.target.value)}
          disabled={disabled}
          autoFocus={autoFocus && !disabled}
          onKeyDown={event => {
            if (!event.nativeEvent.isComposing && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault(); handleSubmit()
            }
          }}
        />
        <button type="submit" disabled={disabled || !text.trim()} aria-label={ui("Add task")}>{ui("Add")}</button>
      </div>
    </form>
  )
}
