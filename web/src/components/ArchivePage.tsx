import { formatLanguage, ui } from '../interfaceLocale'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, format, isValid, parseISO, startOfWeek } from 'date-fns'
import { cachedTaskArchive, readTaskArchive } from '../taskArchiveReader'
import { archiveRows, archiveSummary, searchArchive, type ArchiveRow } from '../taskArchive'
import { projectProgress } from '../projectPlanning'
import type { GoalItem, StarFocusMissionRecord } from '../types'
import '../styles/workflow.css'

const noGoals: GoalItem[]=[]
/** A readable date in the chosen language, with the year only when it is another one. */
function dayLabel(key: string) {
  const day = parseISO(key)
  if (!isValid(day)) return key
  return new Intl.DateTimeFormat(formatLanguage(), {weekday: 'short', month: 'short', day: 'numeric', ...(day.getFullYear() !== new Date().getFullYear() ? {year: 'numeric' as const} : {})}).format(day)
}
interface Props {
  goals?: GoalItem[]
  initialQuery?: string
  folder: string
  mode: 'search' | 'progress' | 'finished'
  date: string
  flush: () => Promise<void>
  missions: StarFocusMissionRecord[]
  onBack: () => void
  onOpen: (row: ArchiveRow) => Promise<void>
}
export function ArchivePage({ goals=noGoals, initialQuery = '', folder, mode: page, date, flush, missions, onBack, onOpen }: Props) {
  // Finished is the search list opened on completed work, newest list date first.
  const finished = page === 'finished'
  const mode = finished ? 'search' : page
  // The last history read shows at once; a fresh read replaces it without a loading state.
  const [data, setData] = useState(() => cachedTaskArchive(folder))
  const [loading, setLoading] = useState(!data)
  const [error, setError] = useState('')
  const rows = useMemo(() => data ? archiveRows(data.dates, goals) : [], [data, goals])
  const unavailable = data?.unavailableFiles?.length ?? 0
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState(initialQuery)
  const [project,setProject]=useState('')
  const [status, setStatus] = useState(finished ? 'done' : 'all')
  const [limit, setLimit] = useState(40)
  const [period, setPeriod] = useState<'day' | 'week'>('day')
  const [selected, setSelected] = useState(date)
  const [opening, setOpening] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const hasFilters = Boolean((mode === 'search' && query.trim()) || project || status !== (finished ? 'done' : 'all'))
  function resetFilters() {
    setQuery('')
    setProject('')
    setStatus(finished ? 'done' : 'all')
    searchInput.current?.focus({preventScroll:true})
  }
  const flushRef = useRef(flush); flushRef.current = flush
  useEffect(() => { if (mode === 'search') searchInput.current?.focus(); else heading.current?.focus() }, [mode])
  useEffect(() => {
    let disposed = false
    setLoading(!cachedTaskArchive(folder)); setError('')
    const read = async () => {
      await flushRef.current()
      return readTaskArchive(folder)
    }
    read()
      .then(next => { if (!disposed) setData(next) })
      .catch(cause => { if (!disposed) setError(cause instanceof Error ? cause.message : String(cause)) })
      .finally(() => { if (!disposed) setLoading(false) })
    return () => { disposed = true }
  }, [attempt, folder])
  useEffect(() => setLimit(40), [query, status, selected, period, project])
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(selected) && isValid(parseISO(selected))
  const base = new Date(`${validDate ? selected : date}T12:00:00`)
  const from = format(period === 'week' ? startOfWeek(base, { weekStartsOn: 1 }) : base, 'yyyy-MM-dd')
  const until = period === 'week' ? format(addDays(new Date(`${from}T12:00:00`), 6), 'yyyy-MM-dd') : from
  const summary = useMemo(() => archiveSummary(rows, from, until,project||undefined), [rows, from, until,project])
  // Typing stays responsive on long histories: the list follows the query a moment later.
  const searchQuery = useDeferredValue(query)
  const results = useMemo(() => {
    const searched = mode === 'search' ? searchArchive(project ? rows.filter(row => row.goalId === project) : rows, searchQuery, status) : searchArchive(summary.roots, '', status)
    return finished ? [...searched].sort((a, b) => b.date.localeCompare(a.date)) : searched
  }, [mode, project, rows, searchQuery, status, summary, finished])
  const sessions = missions.filter(mission => {
    const key = format(new Date(mission.completedAt), 'yyyy-MM-dd')
    return key >= from && key <= until
  })
  const open = async (row: ArchiveRow) => {
    setOpening(true); setError('')
    try { await onOpen(row) } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { setOpening(false) }
  }
  return <section className="archive-page" aria-label={finished ? ui("Finished") : mode === 'search' ? ui("Search history") : ui("Progress")} onKeyDown={event => {
    if (event.key === 'Escape') { event.stopPropagation(); onBack() }
  }}>
    <header className="archive-heading"><button onClick={onBack}>{ui("‹ Tasks")}</button>
      <h2 ref={heading} tabIndex={-1}>{finished ? ui("Finished") : mode === 'search' ? ui("Search") : ui("Progress")}</h2>
      <button disabled={loading} onClick={() => setAttempt(value => value + 1)} aria-label={ui("Refresh history")} title={ui("Refresh history")}>↻</button>
    </header>
    <div className="archive-controls">
      {mode === 'search' ? <input ref={searchInput} type="search" aria-label={ui("Search tasks and steps")} placeholder={ui("Search tasks and steps")} value={query} onChange={event => setQuery(event.target.value)} />
        : <div className="progress-period"><input ref={searchInput} type="date" aria-label={ui("Progress date")} value={selected} onChange={event => setSelected(event.target.value)} />
          <select aria-label={ui("Progress period")} value={period} onChange={event => setPeriod(event.target.value as 'day' | 'week')}><option value="day">{ui("Day")}</option><option value="week">{ui("Week")}</option></select></div>}
      {goals.length>0&&<select className="archive-project-filter" aria-label={ui("Project filter")} value={project} onChange={event=>setProject(event.target.value)}><option value="">{ui("All projects")}</option>{goals.map(goal=><option key={goal.id} value={goal.id}>{goal.text.split('\n')[0]}</option>)}</select>}
      <select aria-label={ui("Task status filter")} value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">{ui("All states")}</option><option value="open">{ui("Unfinished")}</option><option value="done">{ui("Completed")}</option><option value="stopped">{ui("Stopped")}</option>
      </select>
    </div>
    <div className="archive-scroll">
      {mode === 'progress' && !validDate && <p role="status">{ui("Choose a date to view progress.")}</p>}
      {loading && <p role="status">{ui("Loading history…")}</p>}
      {error && <p role="alert" className="workflow-error">{error} <button disabled={loading} onClick={() => setAttempt(value => value + 1)}>{ui("Retry")}</button></p>}
      {unavailable > 0 && <p role="status">{ui("History is incomplete. Unavailable files: {0}.", [unavailable])}</p>}
      {!loading && !error && validDate && mode === 'progress' && <section className="progress-summary" aria-label={ui("Progress summary")}>
        <p className="archive-meta">{ui("{0} · by task list date", [from === until ? dayLabel(from) : ui("{0} to {1}", [dayLabel(from), dayLabel(until)])])}</p>
        <p>{ui("Completed: {0} · Unfinished: {1} · Stopped: {2}", [summary.done, summary.open, summary.stopped])}</p>
        <progress aria-label={ui("Completed parent tasks")} value={summary.done} max={summary.roots.length || 1} />
        {project&&goals.find(goal=>goal.id===project)?.plan?.length ? <p>{ui("Project plan (all dates): {0}/{1} steps completed", [projectProgress(goals.find(goal=>goal.id===project)!,rows).completed, goals.find(goal=>goal.id===project)!.plan!.length])}</p>:null}
        <p>{ui("{0}/{1} steps completed", [summary.stepsDone, summary.stepsTotal])}</p>
        {!project && <p>{ui("{0} focus sessions · {1} planned minutes", [sessions.length, sessions.reduce((total, session) => total + session.durationMinutes, 0)])}</p>}
        <details><summary>{ui("About these totals")}</summary><p>{ui("Tasks are grouped by their list date, not the time they were completed. Steps are counted separately. Focus totals include only retained sessions and their planned duration.")}</p></details>
      </section>}
      {!loading && !error && (mode === 'search' || validDate) && <>
        {results.length ? <p className="archive-meta" role="status">{
          mode === 'search'
            ? (results.length === 1 ? ui("{0} match", [1]) : ui("{0} matches", [results.length]))
            : (results.length === 1 ? ui("{0} task", [1]) : ui("{0} tasks", [results.length]))
        }</p> : <div className="archive-empty">
          <p className="archive-meta" role="status">{mode === 'search' || hasFilters ? ui("No matching tasks.") : ui("No tasks on these dates.")}</p>
          {hasFilters && <button type="button" onClick={resetFilters}>{ui("Reset filters")}</button>}
        </div>}
        <ul className="archive-results">{results.slice(0, limit).map(row => <li key={`${row.date}:${row.task.id}`}>
          <button disabled={opening} onClick={() => void open(row)}>
            <span className="archive-result-title">{row.task.text || ui("Untitled task")}</span>
            {row.parents.length > 0 && <span className="archive-meta">{row.parents.join(' › ')}</span>}
            <span className="archive-meta">{dayLabel(row.date)} · {{ done: ui("Completed"), todo: ui("To do"), partial: ui("In progress"), question: ui("Needs a decision"), stopped: ui("Stopped") }[row.task.status]}{row.task.finish?.by ? ' · ' + ui("Due {0}", [dayLabel(row.task.finish.by)]) : ''}</span>
          </button>
        </li>)}</ul>
        {results.length > limit && <button onClick={() => setLimit(value => value + 40)}>{ui("Show more ({0})", [results.length - limit])}</button>}
      </>}
    </div>
  </section>
}
