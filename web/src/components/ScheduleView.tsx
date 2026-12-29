import { ui, formatLanguage } from '../interfaceLocale'
import { useEffect, useId, useRef, useState } from 'react'
import { api } from '../api'
import { aiErrorMessage } from '../aiErrors'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { minutesOfDay, validUnavailable, type UnavailableTime, planningTaskKey, planningTaskGroups, dayPlanCoverage, validateDayPlan, type DayPlan, type PlannedBlock, type PlanningContext } from '../taskPlanning'
import type { AggregatedTask, AppSettings } from '../types'
import '../styles/day-planning.css'

interface Props {
  date: string
  tasks: AggregatedTask[]
  tasksLoading: boolean
  machines: AppSettings['machines']
  onApply: (schedule: PlannedBlock[], date: string, taskKey: string) => void
  onFocusTask?: (taskId: string, taskText: string) => void
  onClose: () => void
}

export function ScheduleView({ date, tasks, tasksLoading, machines, onApply, onFocusTask, onClose }: Props) {
  const dialogRef = useDialogFocus(onClose)
  const titleId = useId()
  const [preferences] = useState(() => {
    try {
      const value = JSON.parse(localStorage.getItem('todo-sticky-planning-preferences-v1') || '{}')
      return { start: minutesOfDay(value.start) !== null ? value.start as string : '09:00', end: minutesOfDay(value.end) !== null ? value.end as string : '17:00', machines: Array.isArray(value.machines) ? value.machines.filter((name: unknown) => typeof name === 'string') as string[] : [] }
    } catch { return { start: '09:00', end: '17:00', machines: [] } }
  })
  const [start, setStart] = useState(preferences.start)
  const [end, setEnd] = useState(preferences.end)
  const [selectedMachines, setSelectedMachines] = useState<string[]>(preferences.machines)
  const [unavailable, setUnavailable] = useState<UnavailableTime[]>([])
  const [estimates, setEstimates] = useState<Record<string, number>>({})
  const [adjustmentsOpen, setAdjustmentsOpen] = useState(false)
  const proposalHeading = useRef<HTMLHeadingElement>(null)
  const [preferenceError, setPreferenceError] = useState('')
  const [loading, setLoading] = useState(false)
  const [drafting, setDrafting] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState<string | null>(null)
  const [proposal, setProposal] = useState<{ result: DayPlan; context: PlanningContext; taskKey: string } | null>(null)
  const generationRef = useRef(0)
  useEffect(() => () => { generationRef.current += 1 }, [])

  const { required, earlier } = planningTaskGroups(tasks, date)
  const eligible = [...required, ...earlier]
  const taskKey = planningTaskKey(tasks)
  const selected = machines.filter(machine => selectedMachines.includes(machine.name))
  const constraintsKey = JSON.stringify({ unavailable, estimates })
  const contextChanged = proposal && (proposal.taskKey !== taskKey || proposal.context.date !== date
    || proposal.context.start !== start || proposal.context.end !== end
    || JSON.stringify({ unavailable: proposal.context.unavailable, estimates: proposal.context.estimates }) !== constraintsKey
    || JSON.stringify(proposal.context.machines) !== JSON.stringify(selected))
  const startMinute = minutesOfDay(start)
  const endMinute = minutesOfDay(end)
  const validTimes = startMinute !== null && endMinute !== null && endMinute > startMinute && validUnavailable(unavailable)
  const scheduledIds = new Set(proposal?.result.schedule.map(block => block.taskId))
  const deferred = earlier.filter(task => !scheduledIds.has(task.id))
  const coverage = proposal ? dayPlanCoverage(proposal.result.schedule, proposal.context.tasks, proposal.context.date) : null
  const canApply = Boolean(proposal && coverage?.complete && !contextChanged && !loading && !tasksLoading)
  // Focus is attached to the parent task, even when the plan splits it across several blocks.
  const firstHumanBlock = new Map<string, PlannedBlock>()
  for (const block of proposal?.result.schedule ?? []) {
    if (block.assignedTo === 'human' && !firstHumanBlock.has(block.taskId)) firstHumanBlock.set(block.taskId, block)
  }

  useEffect(() => {
    if (!proposal) return
    proposalHeading.current?.scrollIntoView({ block: 'start' })
    proposalHeading.current?.focus({ preventScroll: true })
  }, [proposal])

  const generate = async () => {
    if (tasksLoading || !validTimes || !eligible.length) return
    const generation = ++generationRef.current
    const context: PlanningContext = { date, start, end, tasks, machines: selected, unavailable, estimates }
    try { localStorage.setItem('todo-sticky-planning-preferences-v1', JSON.stringify({ start, end, machines: selectedMachines })); setPreferenceError('') }
    catch { setPreferenceError(ui("These preferences could not be remembered on this device.")) }
    setLoading(true)
    setError(null)
    setProposal(null)
    setDrafting([])
    try {
      const result = await api.llmSchedule({
        tasks: eligible.map((task, order) => ({ ...task, planning: { preferenceOrder: order + 1, maximumMinutes: estimates[task.id] ?? null, unavailable } })), machines: selected, dateStr: date, availableStart: start, availableEnd: end,
      }, blocks => { if (generation === generationRef.current) setDrafting(blocks) })
      if (generation !== generationRef.current) return
      const validated = validateDayPlan(result, context)
      setAdjustmentsOpen(false)
      setProposal({ result: validated, context, taskKey })
    } catch (cause) {
      if (generation !== generationRef.current) return
      setError(aiErrorMessage(cause, ui("Could not generate a plan. Try again; your tasks have not changed.")))
    } finally {
      if (generation === generationRef.current) { setLoading(false); setDrafting([]) }
    }
  }

  return (
    <div className="settings-overlay day-plan-overlay" onClick={onClose}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="day-plan-panel" onClick={event => event.stopPropagation()}>
        <header className="day-plan-header">
          <div><h2 id={titleId}>{ui("Plan day")}</h2><p>{new Intl.DateTimeFormat(formatLanguage(), {weekday:'short',year:'numeric',month:'short',day:'numeric'}).format(new Date(`${date}T12:00:00`))}</p></div>
          <button onClick={onClose} aria-label={ui("Close day plan")}>✕</button>
        </header>
        <div className="day-plan-body">
          <form className="day-plan-options" onSubmit={event => { event.preventDefault(); void generate() }}>
            <fieldset disabled={loading}>
              <legend>{ui("Your available time")}</legend>
              <div className="day-plan-times">
                <label>{ui("From")}<input type="time" value={start} onChange={event => setStart(event.target.value)} required /></label>
                <label>{ui("Until")}<input type="time" value={end} onChange={event => setEnd(event.target.value)} required /></label>
              </div>
              {!validTimes && <p className="day-plan-error">{ui("Each end time must be later than its start time.")}</p>}
            </fieldset>
            <details className="planning-adjustments" open={adjustmentsOpen} onToggle={event => setAdjustmentsOpen(event.currentTarget.open)}>
              <summary>{ui("Adjust task time & breaks")}</summary>
              <fieldset disabled={loading}>
                <legend>{ui("Time budget per task")}</legend>
                <p className="day-plan-hint">{ui("Auto lets AI estimate. Tasks for the selected day come first.")}</p>
                {eligible.map(task => <label className="planning-estimate" key={task.id}>
                  <span>{task.text}</span><select aria-label={ui("Time budget for {0}", [task.text])} value={estimates[task.id] ?? ''} onChange={event => setEstimates(current => {
                    const next = { ...current }; if (event.target.value) next[task.id] = Number(event.target.value); else delete next[task.id]; return next
                  })}><option value="">{ui("Auto")}</option>{[15, 30, 45, 60, 90, 120, 180, 240].map(minutes => <option key={minutes} value={minutes}>{ui("{0} min", [minutes])}</option>)}</select>
                </label>)}
              </fieldset>
              <fieldset disabled={loading}>
                <legend>{ui("Unavailable time")}</legend>
                {unavailable.map((period, index) => <div className="planning-break" key={index}>
                  <input type="time" aria-label={ui("Break {0} start", [index + 1])} value={period.start} onChange={event => setUnavailable(current => current.map((entry, i) => i === index ? { ...entry, start: event.target.value } : entry))} />
                  <span>{ui("to")}</span><input type="time" aria-label={ui("Break {0} end", [index + 1])} value={period.end} onChange={event => setUnavailable(current => current.map((entry, i) => i === index ? { ...entry, end: event.target.value } : entry))} />
                  <button type="button" aria-label={ui("Remove break {0}", [index + 1])} onClick={() => setUnavailable(current => current.filter((_, i) => i !== index))}>×</button>
                </div>)}
                <button type="button" disabled={unavailable.length >= 6} onClick={() => setUnavailable(current => [...current, { start: '12:00', end: '13:00' }])}>{ui("Add break")}</button>
              </fieldset>
            </details>
            {preferenceError && <p role="status" className="day-plan-hint">{preferenceError}</p>}
            {machines.length ? (
              <fieldset disabled={loading} className="day-plan-machines">
                <legend>{ui("Available machines") + " "}<span>{ui("(optional)")}</span></legend>
                {machines.map(machine => (
                  <label key={machine.name}>
                    <input type="checkbox" checked={selectedMachines.includes(machine.name)} onChange={event => setSelectedMachines(current => event.target.checked
                      ? [...current, machine.name] : current.filter(name => name !== machine.name))} />
                    <span>{machine.name}</span>
                  </label>
                ))}
              </fieldset>
            ) : null}
            <button type="submit" className="day-plan-generate" disabled={loading || tasksLoading || !validTimes || !eligible.length}>
              {loading ? ui("Generating proposal…") : proposal ? ui("Generate another proposal") : ui("Generate proposal")}
            </button>
          </form>

          {loading && <p role="status">{ui("Building a proposed plan. Your tasks stay editable after you close this view.")}</p>}
          {/* Blocks show as the model writes them; the plan is checked as a whole before it can be applied. */}
          {loading && drafting.length > 0 && <ol className="day-plan-drafting" aria-live="polite">
            {drafting.map((block, index) => <li key={index}>{`${String(block.time ?? '')}–${String(block.endTime ?? '')} · ${String(block.action ?? '')}`}</li>)}
          </ol>}
          {tasksLoading && <p role="status">{ui("Refreshing tasks. Wait before applying this proposal.")}</p>}
          {error && <p className="day-plan-error" role="alert">{error}</p>}
          {proposal && (
            <section aria-label={ui("Proposed plan")} className="day-plan-proposal">
              <h3 ref={proposalHeading} tabIndex={-1}>{ui("Proposed time blocks: {0}", [proposal.result.schedule.length])}</h3>
              {coverage && coverage.required.length > 0 && (
                <div className={`day-plan-coverage ${coverage.complete ? 'day-plan-hint' : 'day-plan-error'}`} role={coverage.complete ? 'status' : 'alert'}>
                  <strong>{ui("{0} of {1} selected-day tasks planned", [coverage.required.length - coverage.missing.length, coverage.required.length])}</strong>
                  {coverage.missing.length > 0 && (
                    <>
                      <p>{ui("Allow more time or adjust the tasks, then generate another proposal.")}</p>
                      <ul>{coverage.missing.map(task => <li key={task.id}>{task.text}</li>)}</ul>
                    </>
                  )}
                  {coverage.displacesRequired && <p>{ui("Generate another proposal that schedules selected-day tasks before earlier work.")}</p>}
                </div>
              )}
              {proposal.result.plan && <p>{proposal.result.plan}</p>}
              <ol className="day-plan-timeline">
                {proposal.result.schedule.map((block, index) => (
                  <li key={`${block.taskId}:${block.time}:${index}`}>
                    <span className="day-plan-time">{block.time}–{block.endTime}</span>
                    <div><strong id={`${titleId}-parent-${index}`}>{block.parentTask}</strong><p>{block.action}</p>
                      {block.assignedTo !== 'human' && <span className="day-plan-assignee">{block.assignedTo}</span>}
                      {onFocusTask && firstHumanBlock.get(block.taskId) === block && (
                        <button type="button" disabled={!canApply} aria-describedby={`${titleId}-parent-${index}`}
                          onClick={() => {
                            if (!canApply) return
                            onApply(proposal.result.schedule, proposal.context.date, proposal.taskKey)
                            onFocusTask(block.taskId, block.parentTask)
                          }}>{ui("Apply & focus")}</button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {deferred.length > 0 && <details><summary>{ui("Unscheduled tasks: {0}", [deferred.length])}</summary>
                <ul>{deferred.map(task => <li key={task.id}>{task.text}</li>)}</ul>
              </details>}
              <p className="day-plan-hint">{ui("Apply adds these blocks to your tasks and replaces untouched suggestions from this date’s previous plan. Edited, started and older untracked steps stay. You can undo the change.")}</p>
              {contextChanged && <p className="day-plan-error" role="status">{ui("Tasks or planning details changed. Generate a fresh proposal before applying.")}</p>}
            </section>
          )}
        </div>
        <footer className="day-plan-actions">
          <button onClick={onClose}>{proposal ? ui("Discard") : ui("Cancel")}</button>
          <button className="primary" disabled={!canApply}
            onClick={() => { if (proposal && canApply) onApply(proposal.result.schedule, proposal.context.date, proposal.taskKey) }}>{ui("Apply plan")}</button>
        </footer>
      </div>
    </div>
  )
}
