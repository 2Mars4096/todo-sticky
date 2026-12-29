import { ui, formatLanguage } from '../interfaceLocale'
import { open as chooseDirectory } from '@tauri-apps/plugin-dialog'
import { suggestDianeSetup } from '../dianePreparation'
import { suggestWorkspace } from '../dianeWorkspace'
import { createPortal } from 'react-dom'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { dianeRequest, dianeReceiptKey, localShortcut, readDianeReceipts, statusLabels, type DianeBrief, type DianeDispatch, type DianeProjects, type DianeReceipt, type DianeResult } from '../diane'
import { briefReadiness, briefSnapshot, hasBrief } from '../taskBrief'
import { useBriefsEnabled, useDependencyResolver } from '../briefContext'
import type { FinishPromise, Task } from '../types'

const STORAGE = 'sticky-todo-diane-v1'
type Entries = Record<string, DianeReceipt>
interface Context {
  entries: Entries
  connected: boolean
  date: string
  projects: DianeProjects['projects']
  chooseFolder: () => Promise<DianeProjects['projects'][number] | undefined>
  storageError: string
  busy: Set<string>
  keyFor: (id: string, sourceDate?: string) => string
  /** The workspace chosen for one task, keyed by its receipt key and current snapshot. */
  choices: Record<string, string>
  choose: (choice: string, projectId: string) => void
  run: (key: string, text: string, parent: string, steps: string[], projectId: string, brief?: DianeBrief) => Promise<void>
  action: (key: string, action: 'open' | 'stop' | 'retry') => Promise<void>
}
const DianeContext = createContext<Context | null>(null)

export const useLocalShiprite = () => useContext(DianeContext)

export function DianeProvider({ enabled = false, children, date, kbPath }: { enabled?: boolean; children: ReactNode; date: string; kbPath: string }) {
  return enabled ? <ConnectedDianeProvider date={date} kbPath={kbPath}>{children}</ConnectedDianeProvider> : <DianeContext.Provider value={null}>{children}</DianeContext.Provider>
}

function ConnectedDianeProvider({ children, date, kbPath }: { children: ReactNode; date: string; kbPath: string }) {
  const [entries, setEntries] = useState<Entries>({})
  const saved = useRef<Entries>({})
  const [storageError, setStorageError] = useState(ui("Loading Shiprite links"))
  const [projects, setProjects] = useState<DianeProjects>()
  const locks = useRef(new Set<string>())
  const [busy, setBusy] = useState(new Set<string>())
  const [choices, setChoices] = useState<Record<string, string>>({})
  const choose = (choice: string, projectId: string) => setChoices(current => current[choice] === projectId ? current : { ...current, [choice]: projectId })
  const chooseFolder = async () => {
    if (!projects) return
    const root = await chooseDirectory({directory:true,multiple:false,title:ui("Choose Shiprite workspace")})
    if(typeof root !== 'string')return
    const known=projects?.projects.find(p=>p.root.replace(/\/$/,'')===root.replace(/\/$/,''))
    if(known)return known
    const data=await dianeRequest<DianeProjects>('choose-project',undefined,{root})
    setProjects(data)
    const selected=data.projects.find(p=>p.id===data.selected_project_id)||data.projects.find(p=>p.root.replace(/\/$/,'')===root.replace(/\/$/,''))
    if(!selected)throw Error(ui("Open this folder in Shiprite, then choose it here."))
    return selected
  }
  const persist = (next: Entries) => {
    try { localStorage.setItem(STORAGE, JSON.stringify(next)) }
    catch { setStorageError(ui("Cannot save Shiprite links. Free local storage before dispatching.")); throw Error(ui("Cannot save Shiprite links")) }
    saved.current = next
    setEntries(next)
  }
  const update = (key: string, value: DianeReceipt) => persist({ ...saved.current, [key]: value })
  useEffect(() => {
    let disposed = false
    try {
      const parsed = readDianeReceipts(localStorage.getItem(STORAGE))
      saved.current = parsed; setEntries(parsed); setStorageError('')
    } catch {
      setStorageError(ui("Saved Shiprite links could not be read. Dockit remains available; open Shiprite for existing sessions."))
      return // Preserve unreadable receipts; never replace them with an empty poll result.
    }
    const poll = async () => {
      try { const data = await dianeRequest<DianeProjects>('projects'); if (!disposed) setProjects(data) }
      catch (error) {
        if (!disposed) {
          setProjects(undefined)
          try { persist(Object.fromEntries(Object.entries(saved.current).map(([key, receipt]) => [key, locks.current.has(key) ? receipt : { ...receipt, error: String(error) }]))) } catch { /* Keep saved links. */ }
        }
        return
      }
      for (const [key, receipt] of Object.entries(saved.current)) {
        if (disposed || locks.current.has(key)) continue
        try {
          const result = await dianeRequest<DianeResult>('status', receipt.request.request_id)
          if (disposed || locks.current.has(key)) continue
          const previous = saved.current[key]
          // An unchanged status is written (and redrawn) at most once a minute, for the last-check time.
          const unchanged = JSON.stringify(previous.result) === JSON.stringify(result) && !previous.error
          if (unchanged && previous.checkedAt && Date.now() - Date.parse(previous.checkedAt) < 60_000) continue
          update(key, { ...previous, result, error: undefined, checkedAt: new Date().toISOString() })
        } catch (error) {
          if (!disposed && !locks.current.has(key)) {
            try { update(key, { ...saved.current[key], error: String(error) }) } catch { /* Keep the existing link in memory. */ }
          }
        }
      }
    }
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => { await poll(); if (!disposed) timer = setTimeout(tick, 5000) }
    void tick()
    return () => { disposed = true; clearTimeout(timer) }
  }, [])

  const exclusive = async (key: string, work: () => Promise<void>) => {
    if (locks.current.has(key)) return
    locks.current.add(key); setBusy(new Set(locks.current))
    try { await work() }
    catch (error) {
      const receipt = saved.current[key]
      if (receipt) { try { update(key, { ...receipt, error: String(error) }) } catch { /* Storage message is already visible. */ } }
    } finally { locks.current.delete(key); setBusy(new Set(locks.current)) }
  }
  const send = async (key: string) => {
    const receipt = saved.current[key]
    const result = await dianeRequest<DianeResult>('dispatch', undefined, receipt.request)
    update(key, { ...receipt, result, error: undefined, checkedAt: new Date().toISOString() })
  }
  const run = (key: string, text: string, parent: string, steps: string[], projectId: string, brief?: DianeBrief) => exclusive(key, async () => {
    const project=projects?.projects.find(item=>item.id===projectId)
    if (saved.current[key] || storageError || !project?.root) return
    const request: DianeDispatch = { request_id: crypto.randomUUID(), task_key: key, text, parent, steps, project_id: project.id, ...(brief ? { brief } : {}) }
    update(key, { request }) // Durable before any network mutation; retries use this exact snapshot.
    await send(key)
  })
  const action = (key: string, action: 'open' | 'stop' | 'retry') => exclusive(key, async () => {
    if (!projects) return
    const receipt = saved.current[key]
    if (action === 'retry') { await send(key); return }
    const result = await dianeRequest<DianeResult>(action, receipt.request.request_id)
    if (action === 'stop') update(key, { ...receipt, result, error: undefined, checkedAt: new Date().toISOString() })
  })
  return <DianeContext.Provider value={{ entries, date, connected: Boolean(projects), projects:projects?.projects??[], chooseFolder, storageError, busy, keyFor: (id, sourceDate) => dianeReceiptKey(saved.current, kbPath, sourceDate ?? date, id), choices, choose, run, action }}>{children}</DianeContext.Provider>
}

/** Step lines as a dispatch snapshots them: finished steps are marked as context. */
export const dianeStepLines = (steps: Task[]) => steps.map(step => `${step.status === 'done' ? '[done] ' : ''}${step.text}`)

/** The local workspace this task would run in: the one chosen for it, or a unique match. */
export function useDianeDestination(id: string, text: string, sourceDate: string | undefined, parent: string, steps: string[]) {
  const context = useContext(DianeContext)
  const projects = context?.projects
  const joined = [text, parent, ...steps].join('\n')
  const suggested = useMemo(() => projects ? suggestWorkspace(projects, joined)?.id : undefined, [projects, joined])
  if (!context) return undefined
  const chosen = context.choices[choiceKey(context.keyFor(id, sourceDate), id, text, sourceDate, parent, steps)]
  return (chosen ?? suggested) || undefined
}
const choiceKey = (key: string, ...snapshot: unknown[]) => key + '\n' + JSON.stringify(snapshot)

export function DianeAction({ id, text, sourceDate, parent = '', steps = [], finish, briefed = false }: {
  id: string; sourceDate?: string; text: string; parent?: string; steps?: string[]
  /** Tasks carry a brief that must be ready before Start; steps keep the destination check only. */
  finish?: FinishPromise; briefed?: boolean
}) {
  const context = useContext(DianeContext)
  const resolve = useDependencyResolver()
  const briefs = useBriefsEnabled() && briefed
  const [expanded, setExpanded] = useState(false)
  const [folderError,setFolderError]=useState('')
  const [choosing,setChoosing]=useState(false)
  const [setupContext, setSetupContext] = useState('')
  const [preparing, setPreparing] = useState(false)
  const generation = useRef(0)
  const edited = useRef(0)
  const taskSnapshot = JSON.stringify([id, text, sourceDate, parent, steps])
  useEffect(() => {
    generation.current++; edited.current++
    setPreparing(false); setSetupContext(''); setFolderError('')
    return () => { generation.current++ }
  }, [taskSnapshot])
  // A choice belongs to this task as it is now; an edited task asks again.
  const choice = context ? choiceKey(context.keyFor(id, sourceDate), id, text, sourceDate, parent, steps) : ''
  const selectedProject = context && Object.prototype.hasOwnProperty.call(context.choices, choice) ? context.choices[choice] : null
  const setSelectedProject = (projectId: string) => context?.choose(choice, projectId)
  const suggestSetup = async () => {
    if (!context?.connected || preparing) return
    const token = ++generation.current, version = edited.current
    setPreparing(true); setFolderError('')
    try {
      const suggestion = await suggestDianeSetup({ id, date: sourceDate ?? context.date, text, parent, steps, projects: context.projects })
      if (token !== generation.current || version !== edited.current) return
      setSelectedProject(suggestion.project_id ?? ''); setSetupContext(suggestion.context)
      if (!suggestion.project_id) setFolderError(suggestion.reason || ui("Choose a workspace."))
    } catch (error) { if (token === generation.current) setFolderError(String(error)) }
    finally { if (token === generation.current) setPreparing(false) }
  }
  const root = useRef<HTMLSpanElement>(null)
  const panel = useRef<HTMLSpanElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })
  useLayoutEffect(() => {
    if (!expanded || !panel.current || !root.current) return
    const element = panel.current
    const place = () => {
      const viewport = window.visualViewport
      const x = viewport?.offsetLeft ?? 0, y = viewport?.offsetTop ?? 0
      const width = viewport?.width ?? window.innerWidth, height = viewport?.height ?? window.innerHeight
      element.style.maxHeight = `${Math.max(0, height - 24)}px`
      element.style.maxWidth = `${Math.max(0, width - 24)}px`
      const anchor = root.current?.getBoundingClientRect()
      if (!anchor) return
      const box = element.getBoundingClientRect()
      const below = anchor.bottom + 6
      const preferred = below + box.height <= y + height - 12 ? below : anchor.top - box.height - 6
      const top = Math.max(y + 12, Math.min(preferred, y + height - box.height - 12))
      const left = Math.max(x + 12, Math.min(anchor.right - box.width, x + width - box.width - 12))
      setPosition(previous => previous.top === top && previous.left === left ? previous : { top, left })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
    }
  }, [expanded])
  useEffect(() => {
    if (!expanded) return
    const dismiss = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) setExpanded(false) }
    // Listen on the document: a button that is disabled while it works drops focus to the page.
    const escape = (event: KeyboardEvent) => {
      const target = event.target as Node
      if (event.key !== 'Escape' || !(target === document.body || root.current?.contains(target) || panel.current?.contains(target))) return
      setExpanded(false)
      root.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    const timer=setTimeout(()=>panel.current?.querySelector<HTMLElement>('select,button')?.focus(),0)
    return () => {clearTimeout(timer);document.removeEventListener('pointerdown', dismiss);document.removeEventListener('keydown', escape)}
  }, [expanded])
  if (!context) return <span className="diane-action-wrap" title={ui("Enable the local Shiprite connection in Settings → Integrations")}>
    <button type="button" className="task-action diane-action" disabled aria-label={ui("Push to Shiprite · Connection disabled")}>
      <svg className="diane-dot diane-new" viewBox="0 0 16 16" aria-hidden="true"><path d="m5 3 8 5-8 5z"/></svg>
    </button>
  </span>
  const key = context.keyFor(id, sourceDate), receipt = context.entries[key], busy = context.busy.has(key)
  const result = receipt?.result
  const unavailable = Boolean(receipt?.error)
  const pendingQuestion = result?.status === 'attention' && (result.attention_kind === 'reply' || result.attention_kind === 'permission')
  const state = unavailable ? 'unavailable' : result?.status || (receipt ? 'queued' : 'new')
  const label = unavailable ? ui("Disconnected") : result?.stopping ? ui("Stopping") : result?.status === 'attention' && result.attention_kind !== 'reply' ? ui("Needs attention") : result ? statusLabels[result.status] : receipt ? ui("Sending to Shiprite") : ui("Run in Shiprite")
  const suggested=suggestWorkspace(context.projects,[text,parent,...steps].join('\n'))
  const projectId=selectedProject??suggested?.id??''
  const project=context.projects.find(item=>item.id===projectId)
  // Advisory: Start enables exactly as before; a task with a brief also names its first missing item.
  const readiness = briefs && hasBrief(finish) ? briefReadiness(finish, Boolean(project), resolve) : null
  const title = !receipt && !context.connected ? ui("Push to Shiprite · Local Shiprite is not connected") : receipt ? ui("{0}. Open details for {1}", [label, text]) : ui("Push to Shiprite · {0}", [project?.name||ui('Choose workspace')])
  return <span ref={root} className="diane-action-wrap" title={title}>
    <button type="button" className={`task-action diane-action${receipt ? " diane-linked" : ""}`} title={title} aria-label={title}
      aria-expanded={expanded} aria-haspopup="dialog" disabled={busy || (!receipt && !context.connected) || (!receipt && Boolean(context.storageError))}
      onClick={() => { if (!expanded && !receipt && selectedProject === null && !setupContext) void suggestSetup(); setExpanded(value => !value) }}>
      <svg className={`diane-dot diane-${state}`} viewBox="0 0 16 16" aria-hidden="true">
        {state === 'new' ? <path d="m5 3 8 5-8 5z"/> : state === 'attention' ? <path d="m8 2 6 6-6 6-6-6z"/> : state === 'stopped' ? <rect x="4" y="4" width="8" height="8" rx="1"/> : <circle cx="8" cy="8" r="5"/>}
        {state === 'ready' && <path className="diane-mark" d="m5 8 2 2 4-4"/>}
        {state === 'failed' && <path className="diane-mark" d="m6 6 4 4m0-4-4 4"/>}
        {state === 'unavailable' && <path d="M6 8h4"/>}
      </svg>
      {receipt && <span className="diane-status-label">{label}</span>}
    </button>
    {expanded && createPortal(<span ref={panel} style={position} className="diane-details" role="dialog" aria-label={ui("Shiprite task details")}>
      <span className="diane-detail-header">
        <strong>{receipt ? label : ui("Set up session")}</strong>
        <button type="button" className="diane-detail-close" aria-label={ui("Close Shiprite details")} onClick={()=>{setExpanded(false);root.current?.querySelector('button')?.focus()}}>×</button>
      </span>
      {!receipt ? <>
          <label>{ui("Workspace")}<select aria-label={ui("Shiprite workspace")} value={projectId} onChange={event=>{edited.current++;setSelectedProject(event.target.value)}}><option value="">{ui("Choose workspace")}</option>{context.projects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          {project&&<small className="diane-workspace-path">{project.root}</small>}
          <label>{ui("Context")}<textarea aria-label={ui("Session context")} rows={4} maxLength={4000} value={setupContext} onChange={event=>{edited.current++;setSetupContext(event.target.value)}}/></label>
          <span className="diane-detail-actions">
            <button disabled={choosing || !context.connected} onClick={()=>{edited.current++;setChoosing(true);setFolderError('');void context.chooseFolder().then(value=>{if(value)setSelectedProject(value.id)}).catch(e=>setFolderError(String(e))).finally(()=>setChoosing(false))}}>{choosing?ui("Choosing…"):ui("Choose folder…")}</button>
            <button disabled={preparing||!context.connected} onClick={()=>void suggestSetup()}>{preparing?ui("Suggesting…"):ui("Suggest setup")}</button>
            <button disabled={busy||preparing||!context.connected||!project||Boolean(context.storageError)||text.length+setupContext.length+12>20000}
              onClick={()=>void context.run(key, setupContext.trim() ? text+'\n\nContext\n'+setupContext.trim() : text, parent, steps, projectId, briefs ? briefSnapshot(finish) : undefined)}>{ui("Start")}</button>
          </span>
          {readiness && <small className="brief-ready-line">{readiness.label}</small>}
        {(context.storageError||folderError)&&<span role="alert">{context.storageError||folderError}</span>}
      </> : <>
      {result && <span>{result.project_name}</span>}
      <span>{receipt.error || result?.summary || ui("Waiting for Shiprite to acknowledge this request.")}</span>
      {unavailable && receipt.checkedAt && <small>{ui("Last checked {0}", [new Date(receipt.checkedAt).toLocaleString(formatLanguage())])}</small>}
      {result?.artifacts.map((artifact, index) => <span key={index}>{String(artifact.path || artifact.title || artifact.name || ui("Artifact available in Shiprite"))}</span>)}
      <span className="diane-detail-actions">
        <button type="button" title={ui("Open in Shiprite")} disabled={busy || !context.connected || !result} onClick={() => void context.action(key, 'open')}>{result && !unavailable ? localShortcut(result) : ui("Open in Shiprite")}</button>
        {(!result || unavailable) && <button type="button" disabled={busy || !context.connected} onClick={() => void context.action(key, 'retry')}>{ui("Reconnect")}</button>}
        {result && (pendingQuestion || ['queued', 'running'].includes(result.status)) && <button type="button" disabled={busy || !context.connected || result.stopping} onClick={() => void context.action(key, 'stop')}>{result.stopping ? ui("Stopping…") : ui("Stop")}</button>}
      </span>
      </>}
    </span>, document.body)}
  </span>
}
