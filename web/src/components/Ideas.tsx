import { useRef, useState } from 'react'
import { formatLanguage, ui } from '../interfaceLocale'
import { readIdeas, StaleIdea, writeIdea, type Idea } from '../ideas'
import type { GoalItem } from '../types'
import './ideas.css'

export interface DraftProps {
  scope: string
  date: string
  projects: GoalItem[]
  promote: (id: string, text: string, date: string, goalId?: string) => Promise<boolean>
}

// Previous versions promised local-only storage. Never upload these drafts on launch.
export function LocalDrafts({scope, date, projects, promote}: DraftProps) {
  const key = 'dockit-ideas-v1:' + scope
  const [initial] = useState(() => {
    try { return readIdeas(key) } catch { return null }
  })
  const [ideas, setIdeas] = useState<Idea[]>(initial ?? [])
  const [undo, setUndo] = useState<{before: Idea; after?: Idea}>()
  const [added, setAdded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  if (!initial) return <p role="alert">{ui("Ideas need recovery. Existing data has been kept.")}</p>
  if (!initial.length) return null
  const available = projects.filter(item => !item.done && /^[A-Za-z0-9_-]{1,128}$/.test(item.id))
  const current = (id?: string) => available.find(item => item.id === id)?.id
  const dateLabel = new Intl.DateTimeFormat(formatLanguage(), {month:'short', day:'numeric', year:'numeric'})
    .format(new Date(date + 'T12:00:00'))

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

  async function add(idea: Idea) {
    if (saving.current || (idea.pendingDate && idea.pendingDate !== date)) return
    const pending = {...idea, pendingDate: date}
    if (!change(idea, pending)) return
    saving.current = true
    setBusy(true)
    try {
      if (!await promote(idea.id, idea.text, date, current(idea.goalId))) throw new Error()
      if (change(pending)) setAdded(true)
    } catch { setError(ui("Changes are only on this screen. Retry saving before closing the app.")) }
    finally { setBusy(false); saving.current = false }
  }

  function picker(idea: Idea) {
    if (!available.length) return null
    return <select aria-label={ui("Project for {0}", [idea.text])}
      disabled={busy || Boolean(idea?.pendingDate)} value={current(idea.goalId) ?? ''}
      onChange={event => {
        const id = event.target.value
        const after = {...idea, goalId: id || undefined}
        if (change(idea, after)) setUndo({before: idea, after})
      }}>
      <option value="">{ui("No project")}</option>
      {available.map(item => <option key={item.id} value={item.id}>{item.text.split('\n')[0]}</option>)}
    </select>
  }

  return <details className="settings-details ideas-panel">
    <summary>{ui("Ideas")} · {ui("On this device")} ({ideas.length})</summary>
    {error && <p className="day-plan-error" role="alert">{error}</p>}
    {added && <p role="status">{ui("Added to Dockit")}</p>}
    {undo && <div className="idea-actions" role="status">{undo.after
      ? ui("Project: {0}", [projects.find(item => item.id === undo.after?.goalId)?.text.split('\n')[0] || ui("No project")])
      : ui("Idea discarded")}
      <button type="button" disabled={busy} onClick={() => change(undo.after, undo.before)}>{ui("Undo")}</button>
    </div>}
    {ideas.map(idea => <div key={idea.id} className="idea-row">
      <p>{idea.text}</p>
      <div className="idea-actions">{picker(idea)}
        {idea.pendingDate && idea.pendingDate !== date
          ? <span>{ui("Open {0} to finish adding this task.", [idea.pendingDate])}</span>
          : <button type="button" disabled={busy} onClick={() => void add(idea)}>
              {idea.pendingDate ? ui("Retry save") : ui("Add to {0}", [dateLabel])}
            </button>}
        <button type="button" aria-label={ui("Discard idea")} disabled={busy}
          onClick={() => {if (change(idea)) setUndo({before: idea})}}>{ui("Discard")}</button>
      </div>
    </div>)}
  </details>
}
