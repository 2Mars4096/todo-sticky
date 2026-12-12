import { ui } from '../interfaceLocale'
import { useEffect, useRef, useState } from 'react'
import { nextOccurrence, type Cadence, type RoutineSchedules } from '../routines'
import { format } from 'date-fns'
import type { GoalCategory, GoalItem } from '../types'
import '../styles/settings-navigation.css'

interface SidebarProps {
  saving?: boolean
  onDiscardDraft?: () => void

  storageError?: string | null
  recoveryNotice?: string | null
  onRetrySave?: () => void
  routines?: { schedules: RoutineSchedules; error: string; available: boolean; configure: (id: string, cadence: Cadence | 'manual') => void; pause: (id: string) => void; skip: (id: string) => void; retry: () => void }
  collapsed: boolean
  targets: GoalItem[]
  recurring: GoalItem[]
  onToggleCollapse: () => void
  onAddGoal: (category: GoalCategory, text: string) => void | boolean
  onUpdateGoal: (category: GoalCategory, goalId: string, text: string) => void | boolean
  onDeleteGoal: (category: GoalCategory, goalId: string) => void
  /** With it, a delete is saved at once and Undo restores the item; without it, the delete waits for the receipt. */
  onRestoreGoal?: (category: GoalCategory, item: GoalItem, index: number) => void
  onOpenProject?: (id: string) => void
  onToggleGoal: (category: GoalCategory, goalId: string) => void
}

interface SectionProps {
  routines?: SidebarProps['routines']
  title: string
  category: GoalCategory
  items: GoalItem[]
  placeholder: string
  onAddGoal: SidebarProps['onAddGoal']
  onUpdateGoal: SidebarProps['onUpdateGoal']
  onDeleteGoal: SidebarProps['onDeleteGoal']
  onOpenProject?: (id: string) => void
  onToggleGoal: SidebarProps['onToggleGoal']
}

interface RowProps {
  scheduled?: boolean
  paused?: boolean
  category: GoalCategory
  item: GoalItem
  onUpdateGoal: SidebarProps['onUpdateGoal']
  onDeleteGoal: SidebarProps['onDeleteGoal']
  onOpenProject?: (id: string) => void
  onToggleGoal: SidebarProps['onToggleGoal']
}

function goalCount(category: GoalCategory, count: number) {
  if (category === 'targets') {
    return count === 1 ? ui("{0} unfinished goal", [count]) : ui("{0} unfinished goals", [count])
  }
  return count === 1 ? ui("{0} active routine", [count]) : ui("{0} active routines", [count])
}

function GoalRow({
  scheduled, paused,
  category,
  item,
  onUpdateGoal,
  onDeleteGoal,
  onToggleGoal,
  onOpenProject,
}: RowProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.text)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setDraft(item.text)
  }, [item.text])

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus()
  }, [editing])

  const commit = () => {
    setEditing(false)
    const text = draft.trim()
    if (text) { if (onUpdateGoal(category, item.id, text) === false) setEditing(true) }
    else setDraft(item.text)
  }

  return (
    <div className={`goal-row ${item.done ? 'done' : ''}`}>
      {scheduled ? <span className="routine-symbol" aria-hidden="true">↻</span> : <button
        className={`goal-toggle ${item.done ? 'done' : ''}`}
        onClick={() => onToggleGoal(category, item.id)}
        title={scheduled ? paused ? ui("Resume routine") : ui("Pause routine") : item.done ? ui("Mark active") : ui("Mark done")}
        aria-label={`${scheduled ? paused ? ui("Resume") : ui("Pause") : item.done ? ui("Reactivate") : ui("Complete")} ${item.text}`}
        aria-pressed={scheduled ? paused : item.done}
      />}
      {editing ? (
        <textarea
          ref={inputRef}
          className="goal-edit-input"
          rows={1}
          aria-label={ui("Edit {0}", [item.text])}
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              commit()
            }
            if (event.key === 'Escape') {
              event.stopPropagation()
              setEditing(false)
              setDraft(item.text)
            }
          }}
        />
      ) : (
        <span
          className="goal-text"
          role="button"
          tabIndex={0}
          aria-label={category === 'targets' && onOpenProject ? ui("Open project {0}", [item.text.split('\n')[0]]) : undefined}
          data-project-id={category === 'targets' ? item.id : undefined}
          onClick={category === 'targets' && onOpenProject ? () => onOpenProject(item.id) : undefined}
          onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if(category === 'targets' && onOpenProject) onOpenProject(item.id); else setEditing(true) } }}
          onDoubleClick={category === 'targets' && onOpenProject ? undefined : () => setEditing(true)}
          title={category === 'targets' && onOpenProject ? ui("Open project") : ui("Double-click or press Enter to edit")}
        >
          {item.text}
        </span>
      )}
      {category === 'targets' && onOpenProject && <span className="goal-plan-entry" aria-hidden="true">{item.plan?.length ? ui("{0} steps", [item.plan.length]) : '›'}</span>}
      <button
        className="goal-delete"
        onClick={() => onDeleteGoal(category, item.id)}
        title={ui("Delete item")}
        aria-label={ui("Delete {0}", [item.text])}
      >
        <svg className="task-action-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6 2h4l.75 2.5M4.5 4.5l.6 9h5.8l.6-9M6.5 7v4M9.5 7v4" /></svg>
      </button>
    </div>
  )
}

function GoalSection({
  title,
  routines,
  category,
  items,
  placeholder,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onToggleGoal,
  onOpenProject,
}: SectionProps) {
  const [draft, setDraft] = useState('')
  const scheduled = (id: string) => Boolean(routines?.schedules[id] && routines.schedules[id].cadence !== 'manual')
  const openCount = items.filter(item => scheduled(item.id) ? !routines!.schedules[item.id].paused : !item.done).length

  const handleAdd = () => {
    if (!draft.trim()) return
    if (onAddGoal(category, draft) !== false) setDraft('')
  }

  return (
    <section className="goal-section">
      <div className="goal-section-header">
        <h2>{title}</h2>
        {items.length > 0 && <span>{goalCount(category, openCount)}</span>}
      </div>
      {category === 'recurring' && <p className="goal-section-description">{ui("Schedules run on this device.")}</p>}

      <div className="goal-list">
        {items.map(item => (
          <div key={item.id}><GoalRow
            key={item.id}
            category={category}
            item={category === 'recurring' && scheduled(item.id) ? { ...item, done: false } : item}
            onOpenProject={onOpenProject}
            onUpdateGoal={onUpdateGoal}
            onDeleteGoal={onDeleteGoal}
            onToggleGoal={category === 'recurring' && scheduled(item.id) ? () => routines!.pause(item.id) : onToggleGoal}
            scheduled={category === 'recurring' && scheduled(item.id)}
            paused={routines?.schedules[item.id]?.paused}
          />
          {category === 'recurring' && routines && <div className="routine-options">
            <select aria-label={ui("Repeat {0}", [item.text])} disabled={!routines.available} value={routines.schedules[item.id]?.cadence ?? 'manual'}
              onChange={event => routines.configure(item.id, event.target.value as Cadence | 'manual')}>
              <option value="manual">{ui("Manual")}</option><option value="daily">{ui("Daily")}</option><option value="weekdays">{ui("Weekdays")}</option><option value="weekly">{ui("Weekly")}</option>
            </select>
            {scheduled(item.id) && <>
              <span>{routines.schedules[item.id].paused ? ui("Paused") : ui("Next {0}", [nextOccurrence(routines.schedules[item.id], format(new Date(), 'yyyy-MM-dd'))])}</span>
              <button onClick={() => routines!.pause(item.id)}>{routines.schedules[item.id].paused ? ui("Resume") : ui("Pause")}</button>
              {!routines.schedules[item.id].paused && <button onClick={() => routines.skip(item.id)}>{ui("Skip next")}</button>}
            </>}
          </div>}
          </div>
        ))}
      </div>

      <div className="goal-composer">
        <span className="goal-add-mark" aria-hidden="true">+</span>
        <input
          className="goal-composer-input"
          aria-label={placeholder}
          placeholder={placeholder}
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter') { event.preventDefault(); handleAdd() }
            if (event.key === 'Escape') { event.stopPropagation(); setDraft(''); event.currentTarget.blur() }
          }}
        />
      </div>
    </section>
  )
}

export function GoalsSidebar({
  saving, onDiscardDraft,
  routines,
  storageError,
  recoveryNotice,
  onRetrySave,
  collapsed,
  targets,
  recurring,
  onToggleCollapse,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onToggleGoal,
  onOpenProject,
  onRestoreGoal,
}: SidebarProps) {
  // Deleting acts at once with Undo. With onRestoreGoal the delete is saved now and Undo puts the item
  // back; otherwise it is saved when the receipt closes, the panel closes or the page is hidden.
  type Removal = { category: GoalCategory; item: GoalItem; index: number; saved: boolean; label: string }
  const [removed, setRemoved] = useState<Removal | null>(null)
  const removedRef = useRef(removed); removedRef.current = removed
  const callbacks = useRef({ onDeleteGoal, onRestoreGoal }); callbacks.current = { onDeleteGoal, onRestoreGoal }
  const commitRemoval = () => {
    const pending = removedRef.current
    if (!pending) return
    removedRef.current = null
    setRemoved(null)
    if (!pending.saved) callbacks.current.onDeleteGoal(pending.category, pending.item.id)
  }
  const undoRemoval = () => {
    const pending = removedRef.current
    if (!pending) return
    removedRef.current = null
    setRemoved(null)
    if (pending.saved) callbacks.current.onRestoreGoal?.(pending.category, pending.item, pending.index)
  }
  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(commitRemoval, 6000)
    return () => clearTimeout(timer)
  }, [removed])
  useEffect(() => {
    const flush = () => commitRemoval()
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [])
  const removeWithUndo = (category: GoalCategory, id: string) => {
    commitRemoval()
    const list = category === 'targets' ? targets : recurring
    const index = list.findIndex(item => item.id === id)
    if (index < 0) return
    const saved = Boolean(onRestoreGoal)
    if (saved) callbacks.current.onDeleteGoal(category, id)
    const next = { category, item: list[index], index, saved, label: category === 'targets' && onOpenProject ? ui("Project removed") : ui("Deleted") }
    removedRef.current = next
    setRemoved(next)
  }
  const shown = (category: GoalCategory, items: GoalItem[]) =>
    removed?.category === category && !removed.saved ? items.filter(item => item.id !== removed.item.id) : items
  targets = shown('targets', targets)
  recurring = shown('recurring', recurring)
  onDeleteGoal = removeWithUndo
  const openTargets = targets.filter(item => !item.done).length
  const openRoutines = recurring.filter(item => routines?.schedules[item.id] && routines.schedules[item.id].cadence !== 'manual' ? !routines.schedules[item.id].paused : !item.done).length
  return (
    <aside id="goals-panel" className={`goals-sidebar ${collapsed ? 'collapsed' : ''}`} aria-label={ui("Goals and routines")}>
      <div className="sidebar-top">
        {collapsed ? <div className="sidebar-spacer" /> : <span className="goals-heading">{ui("Goals")}</span>}
        <button
          className="sidebar-toggle"
          onClick={onToggleCollapse}
          title={collapsed ? ui("Open goals") : ui("Close goals")}
          aria-label={collapsed ? ui("Open goals") : ui("Close goals")}
          aria-expanded={!collapsed}
        >
          {collapsed ? '›' : <span className="goals-close-label">{ui("Close")}</span>}
        </button>
      </div>

      {collapsed ? (
        <div className="sidebar-mini-stats" aria-label={[goalCount('targets', openTargets), goalCount('recurring', openRoutines)].join(' · ')}>
          <span className="rail-name">{ui("Goals")}</span>
          <div className="mini-stat">
            <strong>{openTargets}</strong>
            <span>{ui("Long")}</span>
          </div>
          <div className="mini-stat">
            <strong>{openRoutines}</strong>
            <span>{ui("Routines")}</span>
          </div>
        </div>
      ) : (
        <div className="sidebar-body">
          {removed && <div className="task-undo-notice goal-undo-notice" role="status">
            <span>{removed.label}</span>
            <button type="button" onClick={undoRemoval}>{ui("Undo")}</button>
            <button type="button" onClick={commitRemoval} aria-label={ui("Dismiss undo")}>×</button>
          </div>}
          {recoveryNotice && <p className="goal-section-description" role="status">{recoveryNotice}</p>}
          {storageError && <div className="settings-error" role="alert">
            <p>{storageError}</p>
            {onRetrySave && <button type="button" onClick={onRetrySave}>{ui("Retry save")}</button>}{onDiscardDraft && <button type="button" onClick={onDiscardDraft}>{ui("Discard unsaved change")}</button>}
          </div>}
          <fieldset disabled={saving} className="todo-goal-write-guard"><GoalSection
            title={ui("Long-term")}
            category="targets"
            items={targets}
            placeholder={ui("Add a goal")}
            onAddGoal={onAddGoal}
            onOpenProject={onOpenProject}
            onUpdateGoal={onUpdateGoal}
            onDeleteGoal={onDeleteGoal}
            onToggleGoal={onToggleGoal}
          />

          {routines?.error && <p className="workflow-error" role="alert">{routines.error} <button onClick={routines.retry}>{ui("Retry")}</button></p>}
          <GoalSection
            routines={routines}
            title={ui("Routines")}
            category="recurring"
            items={recurring}
            placeholder={ui("Add a routine")}
            onAddGoal={onAddGoal}
            onOpenProject={onOpenProject}
            onUpdateGoal={onUpdateGoal}
            onDeleteGoal={onDeleteGoal}
            onToggleGoal={onToggleGoal}
          /></fieldset>
        </div>
      )}
    </aside>
  )
}
