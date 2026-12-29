import { useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatLanguage, ui } from '../interfaceLocale'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { captureProject } from '../projectPlanning'
import { readIdeas, StaleIdea, writeIdea, type Idea } from '../ideas'
import type { GoalItem } from '../types'
import './ideas.css'

export interface IdeasProps {
  scope: string
  date: string
  projects: GoalItem[]
  promote: (id: string, text: string, date: string, goalId?: string) => Promise<boolean>
}

interface Props extends IdeasProps {
  disabled: boolean
  projectId?: string
  onAdded?: () => void
  draft?: string
  clearDraft?: (text: string) => void
}

export function Ideas({scope, date, projects, promote, disabled, draft = '', clearDraft, projectId, onAdded}: Props) {
  const key = 'dockit-ideas-v1:' + scope
  const [open, setOpen] = useState(false)
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [text, setText] = useState('')
  const [project, setProject] = useState<string>()
  const [undo, setUndo] = useState<{before: Idea; after?: Idea}>()
  const [added, setAdded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const title = useId()
  const input = useRef<HTMLTextAreaElement>(null)
  const close = () => setOpen(false)
  const dialog = useDialogFocus(close, {enabled: open, initialFocusRef: input})
  const available = open ? projects.filter(item => !item.done && /^[A-Za-z0-9_-]{1,128}$/.test(item.id)) : []
  const current = (id?: string) => available.find(item => item.id === id)?.id
  const selected = open ? current(projectId ?? project ?? captureProject(text, projects)) : undefined
  const dateLabel = open ? new Intl.DateTimeFormat(formatLanguage(), {month:'short', day:'numeric', year:'numeric'})
    .format(new Date(date + 'T12:00:00')) : ''

  function show() {
    setOpen(true)
    setAdded(false)
    setError('')
    if (!text) setText(draft)
    try { setIdeas(readIdeas(key)) }
    catch { setIdeas([]); setError(ui("Could not save ideas")) }
  }

  function change(before?: Idea, after?: Idea) {
    try {
      setIdeas(writeIdea(key, before, after))
      setAdded(false)
      setUndo(undefined)
      setError('')
      return true
    } catch (cause) {
      setError(cause instanceof StaleIdea ? ui("Ideas changed. Reopen to refresh.") : ui("Could not save ideas"))
      return false
    }
  }

  function save() {
    const value = text.trim()
    if (!value || text.length > 5000 || saving.current) return
    const id = 'idea_' + Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('')
    if (change(undefined, {id, text: value, goalId: selected})) {
      clearDraft?.(value)
      setText('')
      setProject(undefined)
      input.current?.focus()
    }
  }

  async function add(idea: Idea) {
    if (disabled || saving.current || (idea.pendingDate && idea.pendingDate !== date)) return
    const pending = {...idea, pendingDate: date}
    if (!change(idea, pending)) return
    saving.current = true
    setBusy(true)
    try {
      if (!await promote(idea.id, idea.text, date, current(idea.goalId))) throw new Error()
      if (change(pending)) setAdded(true)
      onAdded?.()
    } catch { setError(ui("Changes are only on this screen. Retry saving before closing the app.")) }
    finally { setBusy(false); saving.current = false }
  }

  function picker(idea?: Idea) {
    if (!available.length || (!idea && projectId)) return null
    return <select aria-label={idea ? ui("Project for {0}", [idea.text]) : ui("Project")}
      disabled={busy || Boolean(idea?.pendingDate)} value={(idea ? current(idea.goalId) : selected) ?? ''}
      onChange={event => {
        const id = event.target.value
        if (!idea) return setProject(id)
        const after = {...idea, goalId: id || undefined}
        if (change(idea, after)) setUndo({before: idea, after})
      }}>
      <option value="">{ui("No project")}</option>
      {available.map(item => <option key={item.id} value={item.id}>{item.text.split('\n')[0]}</option>)}
    </select>
  }

  return <>
    <button type="button" className="ideas-trigger" title={ui("Ideas")} aria-label={ui("Ideas")}
      aria-haspopup="dialog" disabled={Boolean(projectId) && disabled} onClick={event => {event.currentTarget.focus(); show()}}>
      {projectId ? ui("Ideas") : <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8H9Zm1 4h4"/>
      </svg>}
    </button>
    {open && createPortal(<div className="settings-overlay day-plan-overlay" onClick={close}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1}
        className="day-plan-panel ideas-panel" onClick={event => event.stopPropagation()}>
        <header className="day-plan-header">
          <div><h2 id={title}>{ui("Ideas")}</h2><p>{ui("On this device")}</p></div>
          <button type="button" aria-label={ui("Close")} onClick={close}>✕</button>
        </header>
        <div className="day-plan-body">
          <textarea ref={input} rows={2} maxLength={5000} placeholder={ui("New idea")} aria-label={ui("New idea")}
            value={text} onChange={event => setText(event.target.value)}
            onKeyDown={event => {
              if (!event.nativeEvent.isComposing && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault(); save()
              }
            }} />
          <div className="idea-actions">{picker()}
            <button type="button" disabled={busy || !text.trim() || text.length > 5000} onClick={save}>{ui("Save idea")}</button>
          </div>
          {error && <p className="day-plan-error" role="alert">{error}</p>}
          {added && <p role="status">{ui("Added to Dockit")}</p>}
          {undo && <div className="idea-actions" role="status">{undo.after
            ? ui("Project: {0}", [projects.find(item => item.id === undo.after?.goalId)?.text.split('\n')[0] || ui("No project")])
            : ui("Idea discarded")}
            <button type="button" disabled={busy} onClick={() => change(undo.after, undo.before)}>{ui("Undo")}</button>
          </div>}
          {ideas.filter(idea => !projectId || idea.goalId === projectId).map(idea => <div key={idea.id} className="idea-row">
            <p>{idea.text}</p>
            <div className="idea-actions">{picker(idea)}
              {idea.pendingDate && idea.pendingDate !== date
                ? <span>{ui("Open {0} to finish adding this task.", [idea.pendingDate])}</span>
                : <button type="button" disabled={busy || disabled} onClick={() => void add(idea)}>
                    {idea.pendingDate ? ui("Retry save") : ui("Add to {0}", [dateLabel])}
                  </button>}
              <button type="button" aria-label={ui("Discard idea")} disabled={busy}
                onClick={() => {if (change(idea)) setUndo({before: idea})}}>{ui("Discard")}</button>
            </div>
          </div>)}
        </div>
      </div>
    </div>, document.body)}
  </>
}
