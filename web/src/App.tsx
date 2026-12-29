import { useSyncExternalStore } from 'react'
import { subscribeLanguage, languageSnapshot } from './interfaceLocale'
import { ui } from './interfaceLocale'
import { SentScreenshots } from './components/SentScreenshots'
import { ExecutionSummary, useReceiptRefresh } from './components/ExecutionSummary'
import { MeetingMonitor, type ReviewRequest } from './components/MeetingMonitor'
import { CitationLookup,TaskCitationContext } from './components/MynitCitation'
import type { MynitSource } from './mynitSource'
import { AssignmentEntry } from './assignmentEntry'
import { assignmentLink } from './execution'
import { assignmentsChanged, savedAssignments, selectedWorkspace, workspaceChanged } from './suiteWorkspace'
import { BriefContext, type DraftState } from './briefContext'
import { briefDraftContext, parseBriefDraft, type DraftField } from './taskBrief'
import { datedNotebookTask } from './suiteWorkspace'
import { requestJson, assertSharedNotebookOwner, notebookCitation } from './cloudAccount'
import { listen } from '@tauri-apps/api/event'
import { DIANE_SHARED_ORIGIN, parseTodoTaskLink, readSharedTodoTask } from './cloudAccount'
import { isTauri } from '@tauri-apps/api/core'
import { invoke } from './notebookCommand'
import { useState, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { SyncProgressView } from './components/SyncProgressView'
import { ProjectPage } from './components/ProjectPage'
import { captureProject, effectiveProject } from './projectPlanning'
import { ArchivePage } from './components/ArchivePage'
import { readTaskArchive } from './taskArchiveReader'
import { archiveRows, type ArchiveRow } from './taskArchive'
import './styles/workflow.css'
import { DateHeader } from './components/DateHeader'
import { DayProgress, TaskList } from './components/TaskList'
import { stepPath } from './taskNesting'
import { DianeProvider } from './components/DianeAction'
import { AddTask } from './components/AddTask'
import { AlbumRecommendations } from './components/AlbumRecommendations'
import { readAlbumHistory, saveAlbumBatch, shownAlbums, type AlbumBatch } from './albumCuration'
import { aiErrorMessage } from './aiErrors'
import { DevToolsPanel } from './components/DevToolsPanel'
import { GoalsSidebar } from './components/GoalsSidebar'
import { MissionControlSidebar } from './components/MissionControlSidebar'
import { TrackingStationOverlay } from './components/TrackingStationOverlay'
import { SettingsPanel } from './components/SettingsPanel'
import { ScheduleView } from './components/ScheduleView'
import { WindowResizeHandles } from './components/WindowResizeHandles'
import { useNoteMaterial } from './noteMaterial'
import { useCalendar } from './hooks/useCalendar'
import { useCloudSync } from './hooks/useCloudSync'
import { useRoutines } from './hooks/useRoutines'
import { format } from 'date-fns'
import { useGoals } from './hooks/useGoals'
import { STAR_FOCUS_DEBUG_TIME_SCALE_OPTIONS, useStarFocus } from './hooks/useStarFocus'
import { useTasks } from './hooks/useTasks'
import { api, waitForPendingWrites } from './api'
import { useAppUpdates } from './hooks/useAppUpdates'
import { copyText } from './clipboard'
import { formatAgentPrompt } from './taskTransfer'
import { planningTaskKey, type PlannedBlock } from './taskPlanning'
import {
  isProviderConfigured,
  PROVIDER_ORDER,
  PROVIDER_PRESETS,
  settingsForProvider,
} from './llmProviders'
import type {
  AppSettings,
  Provider,
  Task,
} from './types'

const READY_LAYOUT_MIGRATION_KEY = 'todo-sticky-ready-layout-v1'
const COMPACT_LAYOUT_MAX_WIDTH = 760
const INTRO_SEEN_KEY = 'todo-sticky-intro-seen-v1'

interface AppNotice {
  kind: 'success' | 'error'
  title: string
  message?: string
}

export default function App() {
  const interfaceVersion = useSyncExternalStore(subscribeLanguage,languageSnapshot)
  useEffect(() => {
    if (!isTauri()) return
    const labels = {toggle:ui('Show or hide Dockit'),quit:ui('Quit Dockit'),about:ui('About Dockit'),
      hide:ui('Hide Dockit'),hideOthers:ui('Hide others'),edit:ui('Edit'),copy:ui('Copy'),paste:ui('Paste'),
      tray:ui('Dockit ({0} to toggle)')}
    void invoke('set_interface_menu',{labels}).catch(error => console.warn('Dockit menu refresh',error))
  },[interfaceVersion])
  const noteMaterial = useNoteMaterial()
  const calendar = useCalendar()
  const tasks = useTasks(calendar.dateStr, calendar.isCurrentDay)
  const goals = useGoals()
  const starFocus = useStarFocus(tasks.tasks, goals.targets)
  const [archivePage, setArchivePage] = useState<'search' | 'progress' | 'finished' | null>(null)
  const projectsEntry = useRef<HTMLButtonElement>(null)
  const [activeProject,setActiveProject]=useState<string|null>(null)
  const [returnProject,setReturnProject]=useState<string|null>(null)
  const projectLeaveGuard=useRef<()=>boolean>(()=>true)
  const registerProjectLeaveGuard=useCallback((guard:(()=>boolean)|null)=>{projectLeaveGuard.current=guard??(()=>true)},[])
  const [projectWriting,setProjectWriting]=useState(false)
  const [archiveQuery, setArchiveQuery] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<ArchiveRow | null>(null)
  const archiveOpener = useRef<HTMLElement | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [settingsAccount, setSettingsAccount] = useState(false)
  const [showPlanner, setShowPlanner] = useState(false)
  const [settingsProvider, setSettingsProvider] = useState<Provider | undefined>()
  const [showTrackingStation, setShowTrackingStation] = useState(false)
  const [showDevTools, setShowDevTools] = useState(false)
  const [firstRun, setFirstRun] = useState(false)
  const [aiLoading, setAiLoading] = useState<string | null>(null)
  // Step suggestions run per task, each shown on its own row; several can run at once.
  const [breakdowns, setBreakdowns] = useState<ReadonlySet<string>>(() => new Set())
  const breakdownsRef = useRef(breakdowns); breakdownsRef.current = breakdowns
  const [breakdownDrafts, setBreakdownDrafts] = useState<Record<string, string[]>>({})
  const [aiSettings, setAiSettings] = useState<AppSettings | null>(null)
  const [providerSwitching, setProviderSwitching] = useState(false)
  const [showAlbumRecommendations, setShowAlbumRecommendations] = useState(false)
  const [albumHistory, setAlbumHistory] = useState<AlbumBatch[]>([])
  const [albumError, setAlbumError] = useState<string | null>(null)
  const [appNotice, setAppNotice] = useState<AppNotice | null>(null)
  const [windowWidth, setWindowWidth] = useState(() => (
    typeof window === 'undefined' ? 1024 : window.innerWidth
  ))
  const restoredOverlaySessionRef = useRef<string | null>(null)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const aiOperationRef = useRef(false)
  const currentFolderRef = useRef(aiSettings?.kbPath ?? '')
  currentFolderRef.current = aiSettings?.kbPath ?? ''
  const navigationRequest = useRef(0)
  const currentDateRef = useRef(calendar.dateStr)
  currentDateRef.current = calendar.dateStr
  const isCompactWindow = windowWidth <= COMPACT_LAYOUT_MAX_WIDTH
  const isDevMode = import.meta.env.DEV
  useEffect(() => {
    if (isTauri() || (!tasks.saving && !tasks.saveError)) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [tasks.saving, tasks.saveError])
  const [assignmentKey,setAssignmentKey] = useState<string>()
  const [citation,setCitation] = useState<{uid:string;date:string;taskId:string;source:MynitSource}>()
  const [taskLink,setTaskLink]=useState<string|null>(()=>{try{return parseTodoTaskLink(window.location.href)||localStorage.getItem('todo-sticky-pending-task-link-v1')}catch{return null}})
  const linkBusy=useRef(false),linkAccountShown=useRef(false),linkMounted=useRef(true)
  const taskLinkRef=useRef(taskLink);taskLinkRef.current=taskLink
  useEffect(()=>{linkMounted.current=true;return()=>{linkMounted.current=false}},[])
  const [linkTick,setLinkTick]=useState(0)


  // Serialized only when the notebook changes, not on every render (the Focus clock re-renders each second).
  const changeKey = useMemo(() => JSON.stringify([tasks.tasks, goals.targets, goals.recurring, starFocus.missionHistory]),
    [tasks.tasks, goals.targets, goals.recurring, starFocus.missionHistory])
  // A pulled change unlocks the screen once its day is reloaded; earlier days are scanned behind it.
  const reloadAfterSync = useCallback(() => tasks.load({ quiet: true, history: 'background' }), [tasks.load])
  const account = useCloudSync({
    kbPath: aiSettings?.kbPath || '',
    ready: Boolean(aiSettings) && !tasks.loading && !tasks.loadError && starFocus.hydrated,
    blocked: Boolean(aiLoading || breakdowns.size || providerSwitching || tasks.saveError || goals.storageError || showPlanner || projectWriting),
    focusActive: Boolean(starFocus.activeSession),
    changeKey,
    flush: tasks.flushPendingSave, reload: reloadAfterSync,
    goals: { targets: goals.targets, recurring: goals.recurring }, missions: starFocus.missionHistory,
    applyGoals: goals.applyCloudGoals, applyMission: starFocus.applyCloudMission,
  })
  // The last known Shiprite status of assigned tasks, shown on their rows.
  const assignmentOwner = account.server === DIANE_SHARED_ORIGIN ? account.user?.uid : undefined
  const ideas = aiSettings && {
    scope: JSON.stringify([aiSettings.kbPath, account.user || account.knownAccount
      ? [account.server, account.user?.uid ?? account.knownAccount?.uid] : null]),
    date: calendar.dateStr, projects: goals.targets, promote: tasks.ensureDatedTask,
  }
  const [scope, setScope] = useState<{owner: string; workspace: string; rows: ReturnType<typeof savedAssignments>}>()
  const currentScope = scope && scope.owner === assignmentOwner ? scope : undefined
  const assignments = currentScope?.rows ?? {}
  const assignmentWorkspace = currentScope?.workspace ?? ''
  useReceiptRefresh(account.auth, account.user, assignmentWorkspace, assignments)
  useEffect(() => {
    const read = () => {
      if (!assignmentOwner || !account.auth || !account.user) { setScope(undefined); return }
      try {
        assertSharedNotebookOwner(account.auth, account.user)
        const workspace = selectedWorkspace(assignmentOwner)
        const rows = workspace ? Object.fromEntries(Object.entries(savedAssignments(assignmentOwner))
          .filter(([, row]) => row.workspace === workspace)) : {}
        setScope({owner: assignmentOwner, workspace, rows})
      } catch { setScope(undefined) }
    }
    read()
    const events = [assignmentsChanged, workspaceChanged, 'storage']
    for (const event of events) window.addEventListener(event, read)
    return () => { for (const event of events) window.removeEventListener(event, read) }
  }, [assignmentOwner, account.auth, account.user])
  const routines = useRoutines(aiSettings?.kbPath ?? '', format(new Date(), 'yyyy-MM-dd'), calendar.isCurrentDay && !tasks.loading && !tasks.loadError && !tasks.saveError && !tasks.rolloverLoading && !tasks.rolloverError && !goals.storageError && !account.applying, goals.recurring, tasks.ensureRoutineTask)
  useEffect(() => {
    if (!account.applying) return
    const shell = document.querySelector<HTMLElement>('.app-shell')
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    shell?.setAttribute('inert', '')
    return () => { shell?.removeAttribute('inert'); if (focused?.isConnected) focused.focus() }
  }, [account.applying])

  useEffect(() => {
    let revealed = false
    let frame = 0
    const reveal = () => {
      if (revealed) return
      revealed = true
      window.__stickyTodoBoot?.record('render-complete', '')
      if (isTauri()) void invoke('frontend_ready').catch(() => {})
    }
    // Commit the real shell before native launch visibility. Two frames allow a paint;
    // the short timer also handles WebKit throttling frames in a hidden window.
    frame = requestAnimationFrame(() => { frame = requestAnimationFrame(reveal) })
    const fallback = setTimeout(reveal, 120)
    return () => { cancelAnimationFrame(frame); clearTimeout(fallback) }
  }, [])
  const updateBlockedReason = starFocus.activeSession
    ? ui("Finish the focus session before updating.")
    : aiLoading || breakdowns.size || providerSwitching || tasks.loading
      ? ui("Wait for the current operation to finish.")
      : undefined
  const appUpdates = useAppUpdates(async () => {
    if (updateBlockedReason) throw new Error(updateBlockedReason)
    await tasks.flushPendingSave()
    await waitForPendingWrites()
  })
  const albumTaskContext = useMemo(() => tasks.tasks.filter(task => task.status !== 'done' && task.status !== 'stopped').map(task => ({
    text: task.text,
    status: task.status,
    steps: task.todaySubtasks.filter(step => step.status !== 'done' && step.status !== 'stopped')
      .map(step => ({ text: step.text, status: step.status })),
  })), [tasks.tasks])
  // Every batch stays with its notebook on this device, so past picks can be reread and never repeat.
  const albumHistoryKey = `todo-sticky-albums-v1:${aiSettings?.kbPath ?? ''}`
  const currentAlbumHistoryKey = useRef(albumHistoryKey)
  currentAlbumHistoryKey.current = albumHistoryKey
  useEffect(() => setAlbumHistory(readAlbumHistory(localStorage, albumHistoryKey)), [albumHistoryKey])
  const canFindAlbums = albumTaskContext.length > 0 && !aiLoading && !tasks.loading

  const presentNotice = useCallback((notice: AppNotice) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    setAppNotice(notice)
    noticeTimerRef.current = setTimeout(() => setAppNotice(null), 6000)
  }, [])
  useEffect(() => () => { if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current) }, [])

  const dismissIntro = useCallback(() => {
    setFirstRun(false)
    try { window.localStorage.setItem(INTRO_SEEN_KEY, 'seen') } catch { /* capture works without browser storage */ }
  }, [])

  const navigateAfterSave = useCallback(async (navigate: () => void) => {
    const request = ++navigationRequest.current
    try { await tasks.flushPendingSave(); if (request === navigationRequest.current) navigate() }
    catch {
      presentNotice({ kind: 'error', title: ui("Date unchanged"), message: ui("Retry saving your changes before switching days.") })
    }
  }, [tasks.flushPendingSave, presentNotice])

  // Restore during the commit. A later animation frame can steal the first
  // keystroke from someone who has already moved into the capture field.
  const restoreArchiveFocus = useRef(false)
  useLayoutEffect(() => {
    if (archivePage || !restoreArchiveFocus.current) return
    restoreArchiveFocus.current = false
    archiveOpener.current?.focus({preventScroll: true})
  }, [archivePage])
  const closeArchive = useCallback(() => {
    navigationRequest.current++
    restoreArchiveFocus.current = true
    setArchivePage(null)
  }, [])
  const openArchiveTask = useCallback(async (row: ArchiveRow) => {
    if(!projectLeaveGuard.current())return
    const request = ++navigationRequest.current
    const folder = currentFolderRef.current
    await tasks.flushPendingSave()
    if (request !== navigationRequest.current || folder !== currentFolderRef.current) return
    setReturnProject(activeProject)
    setActiveProject(null)
    setArchiveTarget(row)
    calendar.goToDate(new Date(`${row.date}T12:00:00`))
    setArchivePage(null)
  }, [tasks.flushPendingSave, calendar.goToDate, activeProject])
  useEffect(() => {
    if (!archiveTarget || tasks.loading || tasks.dataDate !== archiveTarget.date || calendar.dateStr !== archiveTarget.date) return
    const root = document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(archiveTarget.rootId)}"]`)
    if (!root) { if (!tasks.loadError) { presentNotice({ kind: 'error', title: ui("Task is no longer on this date") }); setArchiveTarget(null) }; return }
    const disclosure = root.querySelector<HTMLButtonElement>('.task-steps-toggle')
    if (archiveTarget.task.id !== archiveTarget.rootId && disclosure?.getAttribute('aria-expanded') === 'false') disclosure.click()
    const frame = requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(archiveTarget.task.id)}"]`) ?? root
      target.scrollIntoView({ block: 'center' })
      target.querySelector<HTMLElement>('.task-text')?.focus()
      setArchiveTarget(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [archiveTarget, tasks.loading, tasks.dataDate, tasks.loadError, tasks.tasks, calendar.dateStr, presentNotice])
  useEffect(()=>{
    let disposed=false,unlisten:(()=>void)|undefined
    const accept=(id:string|null)=>{if(!id||disposed||!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(id))return;try{localStorage.setItem('todo-sticky-pending-task-link-v1',id)}catch{}setTaskLink(id);linkAccountShown.current=false;setLinkTick(value=>value+1)}
    const take=()=>{if(isTauri())void invoke<string|null>('take_task_link').then(accept).catch(()=>{})}
    if(isTauri())void listen('todo-task-link',take).then(fn=>{if(disposed)fn();else{unlisten=fn;take()}})
    const fromUrl=()=>accept(parseTodoTaskLink(window.location.href))
    const settled=()=>setTimeout(()=>{if(!disposed)setLinkTick(value=>value+1)},100)
    window.addEventListener('popstate',fromUrl);window.addEventListener('focus',take);document.addEventListener('focusout',settled);document.addEventListener('keyup',settled)
    return()=>{disposed=true;unlisten?.();window.removeEventListener('popstate',fromUrl);window.removeEventListener('focus',take);document.removeEventListener('focusout',settled);document.removeEventListener('keyup',settled)}
  },[])
  const lookupCitation = useMemo(() => {
    const {auth,user,server} = account
    return auth && user && server === DIANE_SHARED_ORIGIN ? (id:string) => notebookCitation(auth,user,id) : undefined
  },[account.auth,account.user,account.server])
  const linkAccount=useRef(account);linkAccount.current=account
  const meetingRequest = useMemo<ReviewRequest>(() => {
    const user = account.user
    return async (path, body) => {
      const current = () => user && linkAccount.current.user === user && linkAccount.current.server === DIANE_SHARED_ORIGIN
      if (!user || !current()) throw Error(ui("Account changed. Reopen the meeting review."))
      const token = await user.getIdToken()
      if (!current()) throw Error(ui("Account changed. Reopen the meeting review."))
      const value = await requestJson(DIANE_SHARED_ORIGIN, path, body ? {method:'POST', body:JSON.stringify(body)} : {}, token)
      if (!current()) throw Error(ui("Account changed. Reopen the meeting review."))
      return value
    }
  }, [account.user])
  useEffect(()=>{
    if(!taskLink||linkBusy.current||tasks.loading||!account.identityReady)return
    // A remembered account that is still reconnecting is never sent to sign-in.
    if(!account.user&&account.knownAccount)return
    if(!account.user||account.server!==DIANE_SHARED_ORIGIN||(!datedNotebookTask(taskLink)&&!account.enabled)){
      if(!linkAccountShown.current){linkAccountShown.current=true;setSettingsAccount(true);setShowSettings(true);presentNotice({kind:'success',title:ui("Shared task waiting"),message:datedNotebookTask(taskLink) ? ui("Sign in with the account that assigned this task.") : ui("Sign in and enable sync to open this task.")})}
      return
    }
    if (linkAccountShown.current && showSettings) { linkAccountShown.current=false; setShowSettings(false); return }
    if(showSettings||showPlanner||showTrackingStation||projectWriting||!projectLeaveGuard.current())return
    const drafts=[...document.querySelectorAll<HTMLTextAreaElement>('textarea.task-inline-edit,textarea.outcome-editor,textarea#quick-add-task')]
    if(drafts.some(field=>field.value.trim()))return
    linkBusy.current=true;const uid=account.user.uid,requested=taskLink
    const current=()=>linkMounted.current&&taskLinkRef.current===requested&&linkAccount.current.user?.uid===uid
    void (async()=>{
      try{
        if (!account.auth || !account.user) throw Error(ui("Sign in to open this notebook task."))
        assertSharedNotebookOwner(account.auth,account.user)
        const local = datedNotebookTask(taskLink)
        const shared = local ? undefined : await readSharedTodoTask(taskLink,aiSettings?.kbPath || await invoke<string>('cloud_task_folder'))
        const target = local ?? shared!
        if (!local) await linkAccount.current.sync()
        const data=await api.extractTaskApi({date:target.date,canonicalDates:true})
        if(!current()||!projectLeaveGuard.current())return
        const rows=archiveRows(data.dates,goals.targets).filter(row=>row.date===target.date&&row.task.id===target.taskId)
        if(rows.length!==1)throw new Error(local ? ui("Open this link in the notebook where you assigned the task. If it was synced, sync this date in Account.") : ui("Sync this date in Account, then open the shared task again. The link is retained."))
        await openArchiveTask(rows[0]);if(!current())return
        setCitation(shared?.source ? {uid,date:target.date,taskId:target.taskId,source:shared.source} : undefined)
        localStorage.removeItem('todo-sticky-pending-task-link-v1');setTaskLink(null)
      }catch(error){if(current())presentNotice({kind:'error',title:ui("Task link waiting"),message:error instanceof Error?error.message:String(error)})}
      finally{linkBusy.current=false;if(linkMounted.current&&taskLinkRef.current!==requested)setLinkTick(value=>value+1)}
    })()
  },[taskLink,account.identityReady,account.knownAccount,account.user?.uid,account.server,account.enabled,tasks.loading,showSettings,showPlanner,showTrackingStation,projectWriting,linkTick])

  const syncState = account.error || account.conflicts.length ? 'attention'
    : !account.enabled || !account.user ? 'local'
      : account.connection !== 'online' && !account.busy ? 'offline'
      : account.busy && !account.background ? 'syncing' : account.upToDate && !tasks.saving ? 'synced' : 'waiting'
  const syncLabel = { attention: ui("Sync needs attention"), local: ui("Local only"), offline: account.message, syncing: ui("Syncing"), synced: ui("Synced with cloud"), waiting: ui("Waiting to sync") }[syncState]

  useEffect(()=>{
    document.querySelector('.action-bar')?.toggleAttribute('inert',projectWriting)
    document.querySelector('.goals-sidebar')?.toggleAttribute('inert',projectWriting)
  },[projectWriting])
  const openProject = (id:string) => {
    if(projectWriting||!projectLeaveGuard.current())return
    setReturnProject(null)
    navigationRequest.current++;setActiveProject(id);setArchivePage(null);goals.setSidebarCollapsed(true);setShowAlbumRecommendations(false)
  }
  const assignProject = (taskId:string,goalId:string,subtaskId?:string) => {
    const project=goals.targets.find(goal=>goal.id===goalId)
    if(goalId && (!project || project.done))return
    if(goalId && !/^[A-Za-z0-9_-]{1,128}$/.test(goalId)){presentNotice({kind:'error',title:ui("Create a new project before linking this older goal.")});return}
    const root=tasks.tasks.find(task=>task.id===taskId)
    if(!root)return
    // A step at any depth inherits the project of its nearest linked ancestor.
    const path=subtaskId?stepPath(root.todaySubtasks,subtaskId):[]
    if(!path)return
    const previous=path.reduce<string|undefined>((inherited,step)=>effectiveProject(step,goals.targets,inherited),effectiveProject(root,goals.targets))
    tasks.assignProject(taskId,goalId||undefined,previous,subtaskId)
  }

  const openSettingsForProvider = useCallback((provider?: Provider) => {
    setSettingsAccount(false)
    setSettingsProvider(provider)
    setShowSettings(true)
  }, [])

  const handleQuickProviderChange = useCallback(async (provider: Provider) => {
    if (!aiSettings) return

    if (provider === aiSettings.provider) {
      if (!isProviderConfigured(aiSettings, provider)) {
        openSettingsForProvider(provider)
      }
      return
    }

    if (!isProviderConfigured(aiSettings, provider)) {
      openSettingsForProvider(provider)
      return
    }

    const nextSettings = settingsForProvider(aiSettings, provider)
    setProviderSwitching(true)
    try {
      await api.saveSettings(nextSettings)
      setAiSettings(nextSettings)
      presentNotice({
        kind: 'success',
        title: ui("AI: {0}", [PROVIDER_PRESETS[provider].shortLabel]),
        message: provider === 'codex'
          ? ui("Using your local Codex login.")
          : ui("Using {0}.", [nextSettings.model]),
      })
    } catch (error) {
      console.error('Provider switch failed', error)
      presentNotice({
        kind: 'error',
        title: ui("Provider unchanged"),
        message: ui("Could not save the selected AI provider."),
      })
    } finally {
      setProviderSwitching(false)
    }
  }, [aiSettings, openSettingsForProvider, presentNotice])

  useEffect(() => {
    api.checkFirstRun().then(isFirst => {
      if (isFirst) {
        try { setFirstRun(!window.localStorage.getItem(INTRO_SEEN_KEY)) }
        catch { setFirstRun(true) }
      }
    }).catch(() => {})
  }, [])

  useEffect(() => {
    api.getSettings().then(setAiSettings).catch(() => {})
  }, [])

  useEffect(() => {
    if(!account.user || account.server!==DIANE_SHARED_ORIGIN || !aiSettings || showSettings || providerSwitching) return
    const unconfigured = aiSettings.providerChosen===false && !aiSettings.apiKey.trim() && !isProviderConfigured(aiSettings,aiSettings.provider)
    if(aiSettings.provider!=='openrouter' && !unconfigured) return
    let disposed=false
    const next=settingsForProvider(aiSettings,'diane')
    void api.saveSettings(next).then(()=>{if(!disposed)setAiSettings(next)}).catch(()=>{})
    return()=>{disposed=true}
  },[account.user,account.server,aiSettings,showSettings,providerSwitching])


  useEffect(() => {
    if (!starFocus.hydrated || typeof window === 'undefined') return

    try {
      if (window.localStorage.getItem(READY_LAYOUT_MIGRATION_KEY)) return
      goals.setSidebarCollapsed(true)
      starFocus.setSidebarCollapsed(true)
      if (starFocus.activeSession) setShowTrackingStation(true)
      window.localStorage.setItem(READY_LAYOUT_MIGRATION_KEY, 'complete')
    } catch (error) {
      console.error('Failed to normalize the ready layout', error)
    }
  }, [
    goals.setSidebarCollapsed,
    starFocus.activeSession,
    starFocus.hydrated,
    starFocus.setSidebarCollapsed,
  ])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const handleResize = () => {
      setWindowWidth(window.innerWidth)
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (!showAlbumRecommendations) return undefined

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowAlbumRecommendations(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [showAlbumRecommendations])

  useEffect(() => {
    setShowPlanner(false)
    setShowAlbumRecommendations(false)
    setAlbumError(null)
  }, [calendar.dateStr])

  useEffect(() => {
    if (!isCompactWindow || (goals.sidebarCollapsed && starFocus.sidebarCollapsed)) return undefined

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!goals.sidebarCollapsed) projectsEntry.current?.focus()
      goals.setSidebarCollapsed(true)
      starFocus.setSidebarCollapsed(true)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isCompactWindow,
    goals.sidebarCollapsed,
    goals.setSidebarCollapsed,
    starFocus.sidebarCollapsed,
    starFocus.setSidebarCollapsed,
  ])

  useEffect(() => {
    if (!isCompactWindow) return
    if (goals.sidebarCollapsed || starFocus.sidebarCollapsed) return

    goals.setSidebarCollapsed(true)
  }, [
    isCompactWindow,
    goals.sidebarCollapsed,
    goals.setSidebarCollapsed,
    starFocus.sidebarCollapsed,
  ])

  useEffect(() => {
    if (!starFocus.hydrated || !starFocus.activeSession || !starFocus.restoredSession) return

    const sessionKey = `${starFocus.activeSession.taskId}:${starFocus.activeSession.startedAt}`
    if (restoredOverlaySessionRef.current === sessionKey) return

    restoredOverlaySessionRef.current = sessionKey

    if (starFocus.sidebarCollapsed) {
      setShowTrackingStation(true)
    }
  }, [
    starFocus.hydrated,
    starFocus.activeSession,
    starFocus.restoredSession,
    starFocus.sidebarCollapsed,
  ])

  useEffect(() => {
    if (starFocus.activeSession) return
    restoredOverlaySessionRef.current = null
  }, [starFocus.activeSession])

  const tasksRef = useRef(tasks); tasksRef.current = tasks
  // Rows being moved to another day leave the list at once.
  const listedTasks = useMemo(() => tasks.moving.size ? tasks.tasks.filter(task => !tasks.moving.has(task.id))
    .map(task => task.todaySubtasks.some(step => tasks.moving.has(`${task.id}/${step.id}`))
      ? { ...task, todaySubtasks: task.todaySubtasks.filter(step => !tasks.moving.has(`${task.id}/${step.id}`)) } : task)
    : tasks.tasks, [tasks.tasks, tasks.moving])
  const handleAIBreakdown = useCallback(async (taskId: string) => {
    if (breakdownsRef.current.has(taskId)) return
    const tasks = tasksRef.current
    const task = tasks.tasks.find(t => t.id === taskId)
    if (!task || task.status === 'done' || task.status === 'stopped' || tasks.loading
      || tasks.dataDate !== currentDateRef.current) return
    const requestDate = currentDateRef.current
    const requestTaskKey = planningTaskKey([task])
    breakdownsRef.current = new Set([...breakdownsRef.current, taskId])
    setBreakdowns(breakdownsRef.current)
    try {
      const existing = task.todaySubtasks.map(s => s.text)
      const result = await api.llmBreakdown({
        taskText: [task.text, task.finish?.doneWhen && `Done when: ${task.finish.doneWhen}`, task.finish?.by && `Committed deadline: ${task.finish.by}`].filter(Boolean).join('\n'),
        existingSubtasks: existing,
      }, steps => setBreakdownDrafts(drafts => ({ ...drafts, [taskId]: steps })))
      if (currentDateRef.current === requestDate && result.subtasks?.length) {
        tasksRef.current.addAISubtasks(taskId, result.subtasks, requestDate, requestTaskKey)
      }
    } catch (e) {
      console.error('AI breakdown failed:', e)
      presentNotice({
        kind: 'error',
        title: ui("Could not break down task"),
        message: ui("Check the AI provider in Settings, then try again."),
      })
    } finally {
      setBreakdownDrafts(drafts => { const { [taskId]: _done, ...rest } = drafts; return rest })
      const rest = new Set(breakdownsRef.current); rest.delete(taskId)
      breakdownsRef.current = rest
      setBreakdowns(rest)
    }
  }, [presentNotice])

  // One brief draft per task at a time. It runs beside everything else and lands only in empty fields.
  const [briefDrafts, setBriefDrafts] = useState<Record<string, DraftState>>({})
  const briefDraftsRunning = useRef(new Set<string>())
  const citationRef = useRef(citation); citationRef.current = citation
  const lookupCitationRef = useRef(lookupCitation); lookupCitationRef.current = lookupCitation
  const briefsRef = useRef(account.briefs); briefsRef.current = account.briefs
  const handleDraftBrief = useCallback(async (taskId: string, busy: () => ReadonlySet<DraftField>) => {
    if (!briefsRef.current) return
    const list = tasksRef.current
    const task = list.tasks.find(t => t.id === taskId)
    if (!task || task.status === 'done' || task.status === 'stopped' || list.loading || briefDraftsRunning.current.has(taskId)) return
    briefDraftsRunning.current.add(taskId)
    setBriefDrafts(drafts => ({ ...drafts, [taskId]: { drafting: true } }))
    try {
      // Meeting evidence helps when the task came from a follow-up; the draft never waits long for it.
      const linked = citationRef.current?.taskId === taskId ? citationRef.current.source : undefined
      const lookup = lookupCitationRef.current
      const source = linked ?? (lookup ? await Promise.race([lookup(taskId).catch(() => undefined), new Promise<undefined>(resolve => setTimeout(resolve, 4000))]) : undefined)
      const result = await api.llmBreakdown({
        taskText: briefDraftContext({ text: task.text, finish: task.finish, steps: task.todaySubtasks }, source?.excerpts.map(excerpt => excerpt.quote)),
        // draftBrief for the native bridge; suggestBrief for the shared agent's breakdown action.
        existingSubtasks: [], draftBrief: true, suggestBrief: true,
      })
      // The host may have refused briefs while the draft was out; then nothing is written.
      if (briefsRef.current) tasksRef.current.applyBriefDraft(taskId, parseBriefDraft(result), busy())
      setBriefDrafts(drafts => ({ ...drafts, [taskId]: { drafting: false, drafted: Date.now() } }))
    } catch (error) {
      setBriefDrafts(drafts => ({ ...drafts, [taskId]: { drafting: false, error: aiErrorMessage(error, ui("Check the AI provider in Settings, then try again.")) } }))
    } finally {
      briefDraftsRunning.current.delete(taskId)
    }
  }, [])
  const briefContext = useMemo(() => ({ tasks: listedTasks, drafts: briefDrafts, enabled: account.briefs, draft: (taskId: string, busy: () => ReadonlySet<DraftField>) => void handleDraftBrief(taskId, busy) }),
    [listedTasks, briefDrafts, account.briefs, handleDraftBrief])

  const handleApplyPlan = useCallback((schedule: PlannedBlock[], date: string, taskKey: string) => {
    if (tasks.loading || date !== calendar.dateStr || taskKey !== planningTaskKey(tasks.tasks)) return
    tasks.applySchedule(schedule, date, taskKey)
    setShowPlanner(false)
  }, [calendar.dateStr, tasks.tasks, tasks.loading, tasks.applySchedule])

  const handleAlbumRecommendations = useCallback(async () => {
    if (!albumTaskContext.length || aiOperationRef.current) return
    aiOperationRef.current = true
    setShowAlbumRecommendations(true)
    setAlbumError(null)
    setAiLoading('albums')
    try {
      const result = await api.llmRecommendAlbums({
        tasks: albumTaskContext,
        excludeAlbums: shownAlbums(albumHistory),
      })
      // Kept even if the day or its tasks changed meanwhile: each batch names the work it was made for.
      const next = saveAlbumBatch(localStorage, albumHistoryKey, albumHistory, {
        ...result, id: crypto.randomUUID(), at: new Date().toISOString(), date: calendar.dateStr,
        tasks: albumTaskContext.map(task => task.text),
      })
      if (currentAlbumHistoryKey.current === albumHistoryKey) setAlbumHistory(next)
    } catch (error) {
      const fallback = ui("Check the AI provider in Settings, then try again.")
      const detail = aiErrorMessage(error, fallback)
      setAlbumError(detail.startsWith('API error:') ? fallback : detail)
    } finally {
      aiOperationRef.current = false
      setAiLoading(null)
    }
  }, [albumTaskContext, albumHistory, albumHistoryKey, calendar.dateStr])

  const handleFocusTask = useCallback((taskId: string, taskText: string) => {
    starFocus.selectTask(taskId, taskText)
    if (starFocus.sidebarCollapsed) {
      setShowTrackingStation(true)
    }
  }, [starFocus.selectTask, starFocus.sidebarCollapsed])

  const handleReviewFocus = useCallback(async () => {
    const mission = starFocus.latestCompletedMission
    if (!mission) return
    const folder = currentFolderRef.current
    const date = currentDateRef.current
    const request = ++navigationRequest.current
    setShowTrackingStation(false)
    try {
      await tasks.flushPendingSave()
      const result = await readTaskArchive(folder)
      if (folder !== currentFolderRef.current || date !== currentDateRef.current || request !== navigationRequest.current) return
      const matches = archiveRows(result.dates).filter(row => row.task.id === mission.taskId || `${row.date}:${row.task.id}` === mission.taskId)
      if (matches.length === 1) await openArchiveTask(matches[0])
      else {
        setArchiveQuery(mission.taskText)
        setArchivePage('search')
        presentNotice({ kind: 'error', title: matches.length ? ui("Find the task by its date") : ui("The focus task may have moved or been removed") })
      }
    } catch {
      presentNotice({ kind: 'error', title: ui("Could not open the task"), message: ui("Your focus session is saved. Retry from Focus when history is available.") })
    }
  }, [starFocus.latestCompletedMission, tasks.flushPendingSave, openArchiveTask, presentNotice])

  const handleCarryForward = useCallback(async (taskId: string, subtaskId?: string) => {
    try {
      const target = await tasks.carryForward(taskId, subtaskId)
      if (!target) return

      presentNotice({
        kind: 'success',
        title: ui("Moved to {0}", [target.actionLabel]),
      })
    } catch (error) {
      console.error('Carry task forward failed:', error)
      presentNotice({
        kind: 'error',
        title: ui("Could not move task"),
        message: error instanceof Error ? error.message : ui("The task could not be moved. Your current edits are still here."),
      })
    }
  }, [tasks.carryForward, presentNotice])

  const handleCopyTask = useCallback(async (text: string, subtasks: Task[], finish?: import('./types').FinishPromise) => {
    try {
      await copyText(formatAgentPrompt({
        text,
        finish,
        subtasks: subtasks.map(subtask => subtask.text),
      }))
      presentNotice({
        kind: 'success',
        title: ui("Task copied"),
        message: ui("Paste it into Codex or another execution agent."),
      })
    } catch (error) {
      console.error('Copy agent prompt failed:', error)
      presentNotice({
        kind: 'error',
        title: ui("Could not copy prompt"),
        message: ui("Clipboard access was unavailable. Try again with the app active."),
      })
    }
  }, [presentNotice])

  const handleToggleGoalsSidebar = useCallback(() => {
    const willExpand = goals.sidebarCollapsed

    if (willExpand && isCompactWindow) {
      starFocus.setSidebarCollapsed(true)
    }

    if (!willExpand && isCompactWindow) projectsEntry.current?.focus()
    goals.toggleSidebar()
  }, [
    goals.sidebarCollapsed,
    goals.toggleSidebar,
    isCompactWindow,
    starFocus.setSidebarCollapsed,
  ])

  const handleToggleMissionSidebar = useCallback(() => {
    const willExpand = starFocus.sidebarCollapsed

    if (willExpand && isCompactWindow) {
      goals.setSidebarCollapsed(true)
    }

    starFocus.toggleSidebar()
  }, [
    goals.setSidebarCollapsed,
    isCompactWindow,
    starFocus.sidebarCollapsed,
    starFocus.toggleSidebar,
  ])

  return (
    <CitationLookup.Provider value={lookupCitation}><AssignmentEntry.Provider value={{requested:assignmentKey,open:(id,date) => {
      setAssignmentKey((date || calendar.dateStr) + ':' + id)
      setSettingsAccount(true); setShowSettings(true)
    },state:id => assignments[id]?.state,link:id => assignmentLink(assignments[id]),workspace:assignmentWorkspace,briefs:account.briefs}}><TaskCitationContext.Provider value={citation && citation.uid === account.user?.uid && citation.date === calendar.dateStr ? citation : undefined}><div data-material={noteMaterial.material} className={`app-shell ${isCompactWindow ? 'is-compact' : 'is-wide'}`}>
      {isTauri() && /Mac/.test(navigator.platform) && <SentScreenshots date={calendar.dateStr}
        disabled={tasks.loading || Boolean(tasks.loadError) || tasks.dataDate !== calendar.dateStr}
        onAdd={(title, steps) => { tasks.addTaskBundle(title, steps); if (firstRun) dismissIntro() }} />}
      {isTauri() && <WindowResizeHandles />}
      <GoalsSidebar
        work={tasks.dataDate === calendar.dateStr && !tasks.loadError ? tasks.tasks : undefined}
        workDate={calendar.dateStr}
        onOpenProject={openProject}
        routines={routines}
        storageError={goals.storageError}
        recoveryNotice={goals.recoveryNotice}
        onRetrySave={goals.retrySave}
        collapsed={goals.sidebarCollapsed}
        targets={goals.targets}
        recurring={goals.recurring}
        onToggleCollapse={handleToggleGoalsSidebar}
        onAddGoal={goals.addGoal}
        onUpdateGoal={goals.updateGoal}
        onDeleteGoal={goals.deleteGoal}
        onRestoreGoal={goals.restoreGoal}
        onToggleGoal={goals.toggleGoal}
      />

      {isCompactWindow && (!goals.sidebarCollapsed || !starFocus.sidebarCollapsed) && (
        <button
          className="sidebar-backdrop"
          onClick={() => {
            goals.setSidebarCollapsed(true)
            starFocus.setSidebarCollapsed(true)
          }}
          aria-label={ui("Close side panel")}
        />
      )}

      <div className="sticky-container">
        {!activeProject && !archivePage && <>
        <DateHeader
          projectBackLabel={returnProject?goals.targets.find(goal=>goal.id===returnProject)?.text.split('\n')[0]:undefined}
          onBackProject={()=>{if(returnProject)openProject(returnProject)}}
          displayDate={calendar.displayDate}
          selectedDate={calendar.selectedDate}
          calendarOpen={calendar.calendarOpen}
          isCurrentDay={calendar.isCurrentDay}

          onPrev={() => { void navigateAfterSave(calendar.goPrev) }}
          onNext={() => { void navigateAfterSave(calendar.goNext) }}
          onToggleCalendar={calendar.toggleCalendar}
          onSelectDate={date => { void navigateAfterSave(() => calendar.goToDate(date)) }}
          onToday={() => { void navigateAfterSave(calendar.goToday) }}
          onCloseCalendar={() => calendar.setCalendarOpen(false)}
        />

        <AddTask
          ideas={ideas}
          onAdd={text => { tasks.addTask(text, captureProject(text, goals.targets)); if (firstRun) dismissIntro() }}
          screenshot={isTauri() && /Mac/.test(navigator.platform) ? {
            context: JSON.stringify([calendar.dateStr, aiSettings?.kbPath]),
            ready: tasks.dataDate === calendar.dateStr,
          } : undefined}
          prominent={!tasks.loading && !tasks.tasks.length}
          autoFocus={!showSettings && !showPlanner && !showTrackingStation}
          disabled={tasks.loading || Boolean(tasks.loadError)}
        />

        </>}
        <div className="action-bar">
          <button className="sync-indicator" onClick={() => { setSettingsAccount(true); setSettingsProvider(undefined); setShowSettings(true) }}
            title={ui("{0}. Open Account", [syncLabel])} aria-label={ui("{0}. Open Account", [syncLabel])}>
            <span className={`sync-mark ${syncState}`} aria-hidden="true">{{ attention: '!', local: '−', offline: '−', syncing: '↻', synced: '✓', waiting: '·' }[syncState]}</span>
          </button>
          {!activeProject && !archivePage && !tasks.loading && !tasks.loadError && <DayProgress tasks={listedTasks} />}
          <div className="spacer" />
          {isDevMode && (
            <button
              aria-label={ui("Dev")} title={ui("Dev")} aria-pressed={showDevTools}
              className={`footer-icon dev-toggle ${showDevTools ? 'active' : ''}`}
              onClick={() => setShowDevTools(value => !value)}
            ><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-14-2 18"/></svg></button>
          )}
          <button
            className="footer-icon" aria-label={ui("Plan")} aria-expanded={showPlanner}
            onClick={event => { event.currentTarget.focus(); setShowPlanner(true) }}
            disabled={!!aiLoading || !tasks.tasks.some(task => task.status !== 'done' && task.status !== 'stopped') || tasks.loading}
            title={ui("Preview an AI plan for the selected date")}
          ><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h5m-5 3h8"/></svg></button>
          <button
            aria-label={ui("Albums")} className={showAlbumRecommendations ? 'footer-icon active' : 'footer-icon'}
            onClick={() => {
              if (showAlbumRecommendations) {
                setShowAlbumRecommendations(false)
              } else if (!canFindAlbums || albumHistory.some(batch => batch.date === calendar.dateStr)) {
                setShowAlbumRecommendations(true)
              } else {
                handleAlbumRecommendations()
              }
            }}
            disabled={!canFindAlbums && !albumHistory.length && aiLoading !== 'albums'}
            aria-expanded={showAlbumRecommendations}
            title={albumTaskContext.length
              ? ui("Recommend albums for the current tasks")
              : ui("Add a task before finding albums")}
          ><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg></button>
          <button className="workflow-entry" aria-current={archivePage === 'search' ? 'page' : undefined} aria-label={ui("Search tasks")} title={ui("Search tasks")} onClick={event => { if(!projectLeaveGuard.current())return; navigationRequest.current++; archiveOpener.current = event.currentTarget; goals.setSidebarCollapsed(true); calendar.setCalendarOpen(false); setShowAlbumRecommendations(false); setArchiveQuery(''); setActiveProject(null); setArchivePage('search') }}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8" cy="8" r="5"/><path d="m12 12 5 5"/></svg>
          </button>
          <button className="workflow-entry" aria-current={archivePage === 'progress' ? 'page' : undefined} aria-label={ui("Progress")} title={ui("Progress")} onClick={event => { if(!projectLeaveGuard.current())return; navigationRequest.current++; archiveOpener.current = event.currentTarget; goals.setSidebarCollapsed(true); calendar.setCalendarOpen(false); setShowAlbumRecommendations(false); setActiveProject(null); setArchivePage('progress') }}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3v14h14M7 14V9m4 5V5m4 9v-7"/></svg>
          </button>
          <button className="workflow-entry" aria-current={archivePage === 'finished' ? 'page' : undefined} aria-label={ui("Finished")} title={ui("Finished")} onClick={event => { if(!projectLeaveGuard.current())return; navigationRequest.current++; archiveOpener.current = event.currentTarget; goals.setSidebarCollapsed(true); calendar.setCalendarOpen(false); setShowAlbumRecommendations(false); setActiveProject(null); setArchivePage('finished') }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></svg>
          </button>
          {!isCompactWindow && <div
            className={`provider-quick-control ${
              aiSettings && isProviderConfigured(aiSettings, aiSettings.provider)
                ? 'configured'
                : 'needs-setup'
            }`}
            title={aiSettings
              ? isProviderConfigured(aiSettings, aiSettings.provider)
                ? ui("AI provider: {0}", [PROVIDER_PRESETS[aiSettings.provider].label])
                : ui("Set up {0}", [PROVIDER_PRESETS[aiSettings.provider].label])
              : ui("Loading AI provider")}
          >
            <span className="provider-status-dot" aria-hidden="true" />
            <select
              value={
                aiSettings && isProviderConfigured(aiSettings, aiSettings.provider)
                  ? aiSettings.provider
                  : ''
              }
              onChange={event => handleQuickProviderChange(event.target.value as Provider)}
              disabled={!aiSettings || providerSwitching || Boolean(aiLoading)}
              aria-label={ui("Active AI provider")}
              aria-busy={providerSwitching}
            >
              {!aiSettings && <option value="">{ui("AI")}</option>}
              {aiSettings && !isProviderConfigured(aiSettings, aiSettings.provider) && (
                <option value="">{ui("Set up {0}", [PROVIDER_PRESETS[aiSettings.provider].shortLabel])}</option>
              )}
              {PROVIDER_ORDER.filter(provider => isTauri() || provider === 'diane').map(provider => (
                <option key={provider} value={provider}>
                  {aiSettings && !isProviderConfigured(aiSettings, provider)
                    ? ui("Set up {0}", [PROVIDER_PRESETS[provider].shortLabel])
                    : PROVIDER_PRESETS[provider].shortLabel}
                </option>
              ))}
            </select>
          </div>}
          <button
            className="gear settings-update-button footer-icon"
            onClick={event => { event.currentTarget.focus(); openSettingsForProvider() }}
            title={appUpdates.needsAttention ? ui("Settings · Update ready") : ui("Settings")}
            aria-label={appUpdates.needsAttention ? ui("Settings, update ready") : ui("Settings")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.2 3-.6 2.2-2 .9-2.1-.6-2 3.4L4 10.5v2.9L2.5 15l2 3.4 2.1-.6 2 .9.6 2.3h4.4l.6-2.3 2-.9 2.1.6 2-3.4-1.5-1.6v-2.9l1.5-1.6-2-3.4-2.1.6-2-.9-.6-2.2z"/><circle cx="11.4" cy="12" r="3"/></svg>
            {appUpdates.needsAttention && <span className="update-dot settings-update-dot" aria-hidden="true" />}
          </button>
        </div>

        {activeProject ? <ProjectPage missions={starFocus.missionHistory} assignments={assignments} ideas={ideas}
          key={`${activeProject}:${aiSettings?.kbPath}`} goalId={activeProject} goals={goals.targets} folder={aiSettings?.kbPath??''}
          flush={tasks.flushPendingSave} getGoal={goals.currentProject} saveGoal={goals.saveProject} reloadTasks={tasks.load}
          onWriting={setProjectWriting} registerLeaveGuard={registerProjectLeaveGuard} onOpen={openArchiveTask} onBack={()=>{if(!projectWriting){const id=activeProject;setActiveProject(null);goals.setSidebarCollapsed(false);requestAnimationFrame(()=>document.querySelector<HTMLElement>(`[data-project-id="${CSS.escape(id)}"]`)?.focus())}}} /> : archivePage ? <ArchivePage goals={goals.targets} key={`${archivePage}:${aiSettings?.kbPath}`} folder={aiSettings?.kbPath ?? ''} initialQuery={archiveQuery} mode={archivePage} date={calendar.dateStr}
          flush={tasks.flushPendingSave} missions={starFocus.missionHistory} onBack={closeArchive} onOpen={openArchiveTask} /> : <>
        {calendar.isCurrentDay && account.user && account.server === DIANE_SHARED_ORIGIN &&
          <MeetingMonitor key={account.user.uid} owner={account.user.uid} request={meetingRequest} onAdded={() => { if (account.enabled) void account.sync() }}/>}
        {firstRun && !showSettings && (
          <div className="first-use-note">
            <p>{ui("AI assistance is optional.")}</p>
            <button onClick={event => { event.currentTarget.focus(); openSettingsForProvider(aiSettings?.provider) }}>{ui("Set up AI")}</button>
            <button onClick={dismissIntro} aria-label={ui("Dismiss introduction")}>✕</button>
          </div>
        )}

        {tasks.saveError && (
          <div className="task-save-error" role="alert">
            <div><strong>{ui("Changes not saved · {0}", [tasks.saveError.date])}</strong><p>{tasks.saveError.message}</p></div>
            <button disabled={tasks.saving} onClick={async () => {
              if (await tasks.retrySave() && tasks.dataDate !== calendar.dateStr) await tasks.load()
            }}>{tasks.saving ? ui("Retrying…") : ui("Retry save")}</button>
          </div>
        )}

        {aiLoading && (
          <div className="ai-loading">
            <div className="spinner" />
            <span>
              {aiLoading === 'schedule'
                ? ui("Generating schedule...")
                : aiLoading === 'albums'
                  ? ui("Finding albums...")
                  : ui("Breaking down task...")}
            </span>
          </div>
        )}

        <DianeProvider enabled={aiSettings?.connectDiane === true} date={calendar.dateStr} kbPath={aiSettings?.kbPath || "default"}>
          {!tasks.loading && !tasks.loadError && tasks.dataDate === calendar.dateStr && (
            <ExecutionSummary tasks={listedTasks} assignments={assignments} />
          )}
          <BriefContext.Provider value={briefContext}><TaskList
            projects={goals.targets} onOpenProject={openProject} onAssignProject={assignProject}
            rolloverLoading={tasks.rolloverLoading}
            rolloverError={tasks.rolloverError}
            tasks={listedTasks}
            dateKey={calendar.dateStr}
            loading={tasks.loading}
            loadError={tasks.loadError}

            selectedTaskId={starFocus.selectedTaskId}
            focusLocked={Boolean(starFocus.activeSession)}
            isCurrentDay={calendar.isCurrentDay}
            moveTargetLabel={tasks.carryForwardTarget.actionLabel}
            onToggle={tasks.toggleStatus}
            onDelete={tasks.deleteTask}
            onPush={handleCarryForward}
            onCopyTask={handleCopyTask}
            onTextChange={tasks.updateTaskText}
            onUpdateFinish={tasks.updateFinish}
            onReview={tasks.reviewTask}
            onAddSubtask={tasks.addSubtask}
            onAddTask={tasks.addTask}
            onMoveToToday={tasks.moveToToday}
            onReorderTask={tasks.reorderTasks}
            onPlaceTask={tasks.placeTask}
            onReorderSubtask={tasks.reorderSubtasks}
            onAIBreakdown={handleAIBreakdown}
            breakdownDrafts={breakdownDrafts}
            onFocusTask={handleFocusTask}
            onGoToday={() => { void navigateAfterSave(calendar.goToday) }}
            onRetryLoad={tasks.load}
          /></BriefContext.Provider>
        </DianeProvider>

        {isDevMode && showDevTools && (
          <DevToolsPanel
            taskCount={tasks.tasks.length}
            missionActive={Boolean(starFocus.activeSession)}
            missionTimeScale={starFocus.debugTimeScale}
            missionTimeScaleOptions={[...STAR_FOCUS_DEBUG_TIME_SCALE_OPTIONS]}
            onAddSampleTask={tasks.addDebugTask}
            onAddTaskPack={tasks.addDebugTaskPack}
            onClearDay={tasks.clearAllTasks}
            onReload={tasks.load}
            onSetMissionTimeScale={starFocus.setDebugTimeScale}
          />
        )}

        {showAlbumRecommendations && (
          <AlbumRecommendations
            history={albumHistory}
            date={calendar.dateStr}
            loading={aiLoading === 'albums'}
            error={albumError}
            onClose={() => setShowAlbumRecommendations(false)}
            onRegenerate={canFindAlbums ? handleAlbumRecommendations : undefined}
          />
        )}

        {tasks.undo && (
          <div className="task-undo-notice" role="status">
            <span>{tasks.undo.label}</span>
            <button disabled={tasks.loading} onClick={tasks.undoLastAction}>{ui("Undo")}</button>
            <button onClick={tasks.dismissUndo} aria-label={ui("Dismiss undo")}>✕</button>
          </div>
        )}

        </>}
        {appNotice && !showSettings && !showPlanner && !showTrackingStation && (
          <div
            className={`schedule-toast ${appNotice.kind}`}
            onClick={() => setAppNotice(null)}
            role="status"
          >
            <strong>{appNotice.title}</strong>
            {appNotice.message && <p>{appNotice.message}</p>}
          </div>
        )}
        {showPlanner && (
          <ScheduleView date={calendar.dateStr} tasks={tasks.tasks} tasksLoading={tasks.loading} machines={aiSettings?.machines ?? []}
            onFocusTask={starFocus.activeSession ? undefined : handleFocusTask}
            onApply={handleApplyPlan} onClose={() => setShowPlanner(false)} />
        )}
        {showSettings && (
          <SettingsPanel
            account={account}
            initialAccount={settingsAccount}
            noteMaterial={noteMaterial.material}
            onNoteMaterial={noteMaterial.choose}
            materialSaveError={noteMaterial.error}
            appUpdates={appUpdates}
            updateBlockedReason={updateBlockedReason}
            onClose={() => {
              setAssignmentKey(undefined)
              setShowSettings(false)
              dismissIntro()
              setSettingsProvider(undefined)
            }}
            onBeforeSave={tasks.flushPendingSave}
            onSaved={settings => {
              const folderChanged = aiSettings?.kbPath !== settings.kbPath
              setAiSettings(settings)
              if (folderChanged) { tasks.dismissUndo(); void tasks.load() }
            }}
            firstRun={firstRun}
            initialProvider={settingsProvider}
          />
        )}
      </div>

      <MissionControlSidebar
        collapsed={starFocus.sidebarCollapsed}
        taskCount={tasks.tasks.length}
        selectedTaskText={starFocus.selectedTaskText}
        sessionDurationMinutes={starFocus.sessionDurationMinutes}
        activeSession={starFocus.activeSession}
        activeSnapshot={starFocus.activeSnapshot}
        missionHistory={starFocus.missionHistory}
        onReviewTask={handleReviewFocus}
        latestCompletedMission={starFocus.latestCompletedMission}
        restoredSession={starFocus.restoredSession}
        onToggleCollapse={handleToggleMissionSidebar}
        onOpenOverlay={() => setShowTrackingStation(true)}
        onSelectDuration={starFocus.setSessionDuration}
        onLaunch={starFocus.launchSession}
        onPause={starFocus.pauseSession}
        onResume={starFocus.resumeSession}
        onCancel={starFocus.cancelSession}
        onComplete={starFocus.completeSession}
        onClearSelection={starFocus.clearSelectedTask}
        onDismissCompletion={starFocus.dismissCompletion}
        onClearHistory={starFocus.clearHistory}
        onResetOrbitMap={starFocus.resetOrbitMap}
      />

      <nav className="notebook-nav">
        <button aria-label={ui("Tasks")} title={ui("Tasks")}
          aria-current={!showTrackingStation && goals.sidebarCollapsed && !activeProject ? 'page' : undefined}
          disabled={projectWriting} onClick={() => {
            if (!projectLeaveGuard.current()) return
            navigationRequest.current++
            setActiveProject(null)
            setReturnProject(null)
            setArchivePage(null)
            setArchiveTarget(null)
            goals.setSidebarCollapsed(true)
            starFocus.setSidebarCollapsed(true)
            calendar.setCalendarOpen(false)
            setShowAlbumRecommendations(false)
          }}>
          <span className="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3h14a2 2 0 0 1 2 2v10l-6 6H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path className="note-fold" fill="none" d="M15 21v-5a1 1 0 0 1 1-1h5"/></svg></span>
        </button>
        <button ref={projectsEntry} aria-label={ui("Projects")} title={ui("Projects")}
          aria-current={!showTrackingStation && (!goals.sidebarCollapsed || activeProject) ? 'page' : undefined}
          aria-controls="goals-panel" aria-expanded={!goals.sidebarCollapsed}
          onClick={event => {
            event.currentTarget.focus()
            handleToggleGoalsSidebar()
            if (goals.sidebarCollapsed) requestAnimationFrame(() => {
              document.querySelector<HTMLButtonElement>('#goals-panel:not(.collapsed) .sidebar-toggle')?.focus()
            })
          }}>
          <span className="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 21V4h8l2 3h6v10h-8l-2-3H5"/></svg></span>
        </button>
        <button aria-label={ui("Focus")} aria-expanded={showTrackingStation}
          aria-current={showTrackingStation ? 'page' : undefined}
          onClick={event => { event.currentTarget.focus(); goals.setSidebarCollapsed(true); setShowTrackingStation(true) }}
          title={starFocus.activeSession?.pausedAt ? ui("Focus paused") : starFocus.activeSession ? ui("Focus session in progress") : ui("Open Focus Mode")}>
          <span className="nav-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/></svg></span>
          {starFocus.activeSnapshot && <span className="compact-focus-clock">
            {starFocus.activeSession?.pausedAt ? 'Ⅱ ' : ''}{Math.floor(Math.ceil(starFocus.activeSnapshot.remainingMs / 1000) / 60)}:{String(Math.ceil(starFocus.activeSnapshot.remainingMs / 1000) % 60).padStart(2, '0')}
          </span>}
        </button>
      </nav>

      {showTrackingStation && (
        <TrackingStationOverlay
          collapsed={starFocus.sidebarCollapsed}
          taskCount={tasks.tasks.length}
          selectedTaskText={starFocus.selectedTaskText}
          sessionDurationMinutes={starFocus.sessionDurationMinutes}
          archiveRetentionLimit={starFocus.archiveRetentionLimit}
          activeSession={starFocus.activeSession}
          activeSnapshot={starFocus.activeSnapshot}
          missionHistory={starFocus.missionHistory}
          onReviewTask={handleReviewFocus}
        latestCompletedMission={starFocus.latestCompletedMission}
          restoredSession={starFocus.restoredSession}
          onClose={() => setShowTrackingStation(false)}
          onSelectDuration={starFocus.setSessionDuration}
          onSelectArchiveRetentionLimit={starFocus.setArchiveRetentionLimit}
          onLaunch={starFocus.launchSession}
          onPause={starFocus.pauseSession}
          onResume={starFocus.resumeSession}
          onCancel={starFocus.cancelSession}
          onComplete={starFocus.completeSession}
          onClearSelection={starFocus.clearSelectedTask}
          onDismissCompletion={starFocus.dismissCompletion}
          onClearHistory={starFocus.clearHistory}
          onResetOrbitMap={starFocus.resetOrbitMap}
        />
      )}
    </div>{account.applying && !account.background && <div className="cloud-sync-applying"><div>{account.progress ? <SyncProgressView progress={account.progress} /> : ui("Updating your notes…")}</div></div>}</TaskCitationContext.Provider></AssignmentEntry.Provider></CitationLookup.Provider>
  )
}
