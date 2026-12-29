import { useEffect, useMemo, useRef, useState } from 'react'
import { assertSharedNotebookOwner, DIANE_SHARED_ORIGIN, requestJson, type Auth, type User } from '../cloudAccount'
import { statusLabels } from '../diane'
import { executionRows, executionTargets, refreshReceipt, type ExecutionRow } from '../execution'
import { formatLanguage, ui } from '../interfaceLocale'
import { assignmentStates, selectedWorkspace, type SavedAssignment } from '../suiteWorkspace'
import type { AggregatedTask } from '../types'
import { useLocalShiprite } from './DianeAction'
import { SuiteLink } from './SuiteLink'
import './execution-summary.css'

interface Props { tasks: AggregatedTask[]; assignments?: Record<string, SavedAssignment>; auth?: Auth | null; user?: User | null }

function useReceiptRefresh(auth: Props['auth'], user: Props['user'], rows: ExecutionRow[]) {
  const queue = useRef(rows)
  queue.current = rows
  const workspace = rows.find(row => 'assignment' in row)?.assignment.workspace
  useEffect(() => {
    if (!auth || !user || !workspace) return
    const controller = new AbortController()
    const {signal} = controller
    let offset = 0
    let busy = false
    let next = 0
    const tick = async () => {
      if (document.hidden || !navigator.onLine || busy || Date.now() < next) return
      const pending = queue.current.filter(row => 'assignment' in row)
      if (!pending.length) return
      busy = true
      next = Date.now() + 60_000
      try {
        assertSharedNotebookOwner(auth, user)
        const token = await user.getIdToken()
        const get = async (path: string) => {
          signal.throwIfAborted()
          assertSharedNotebookOwner(auth, user)
          if (selectedWorkspace(user.uid) !== workspace) return
          const result = await requestJson(DIANE_SHARED_ORIGIN, path, {signal}, token, 8_000)
          signal.throwIfAborted()
          assertSharedNotebookOwner(auth, user)
          if (selectedWorkspace(user.uid) !== workspace) return
          return result
        }
        const batch = Array.from({length: Math.min(4, pending.length)}, () => pending[offset++ % pending.length])
        await Promise.allSettled(batch.map(row => refreshReceipt(user.uid, row.taskId, row.assignment, get)))
      } catch { /* Keep last confirmed states during connection loss. */ }
      finally { busy = false }
    }
    void tick()
    const interval = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('online', tick)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('online', tick)
    }
  }, [auth, user, workspace])
}

export function ExecutionSummary({tasks, assignments = {}, auth, user}: Props) {
  const local = useLocalShiprite()
  const targets = useMemo(() => executionTargets(tasks), [tasks])
  const rows = executionRows(targets, local, assignments)
  useReceiptRefresh(auth, user, rows)
  const [expanded, setExpanded] = useState(false)
  if (!rows.length) return null
  return <section className="execution-summary" aria-label={ui("Shiprite task details")}>
    {(expanded ? rows : rows.slice(0, 1)).map(row => {
      const label = 'assignment' in row ? ui(assignmentStates[row.assignment.state])
        : row.receipt.result!.status === 'attention' ? ui("Needs attention") : statusLabels[row.receipt.result!.status]
      const at = 'assignment' in row ? row.assignment.at : row.receipt.checkedAt
      const checked = at && Number.isFinite(Date.parse(at)) ? ui("Last checked {0}", [new Date(at).toLocaleString(formatLanguage())]) : ''
      const content = <><span>{ui("Shiprite · {0}", [label])}</span><span>{row.text}</span>
        <span className="execution-action">{ui("Open in Shiprite")}</span></>
      return <div key={'local' in row ? row.local : row.assignment.id} title={[row.text, checked].filter(Boolean).join('\n')}>
        {'local' in row ? <button type="button" disabled={local?.busy.has(row.local)}
          onClick={() => void local?.action(row.local, 'open')}>{content}</button>
          : <SuiteLink destination="shiprite" href={row.url}>{content}</SuiteLink>}
      </div>
    })}
    {rows.length > 1 && <button type="button" className="execution-more" aria-expanded={expanded}
      onClick={() => setExpanded(value => !value)}>{expanded ? ui("Show less") : ui("Show more ({0})", [rows.length - 1])}</button>}
  </section>
}
