import { ui } from '../interfaceLocale'
import { useCallback, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { invoke } from '../notebookCommand'
import { api, waitForPendingWrites } from '../api'
import { connectAccount, googleSignIn, requestJson, signOut, selectedSharedServiceOrigin, DIANE_SHARED_ORIGIN, type Auth, type User } from '../cloudAccount'
import { forgetMeetingFollowups } from '../meetingFollowups'
import { canonical, legacyMission, reconcile, syncServerUrl, validateRecords, goalPlanningSupported, hasGoalPlanningMetadata, migrateGoalMetadata, mergeSyncPayload, type MergeChoices, type CloudRecord, type SyncAction, type SyncBaseline, type SyncPayload } from '../cloudSync'
import { nextSyncProgress, syncRecordLabel, yieldSyncUi, type SyncProgress } from '../syncProgress'
import { preserveConflict, reviewedConflictMatches, type SyncRecoveryEntry } from '../syncConflicts'
import type { GoalItem, StarFocusMissionRecord, Task } from '../types'
import { syncMission } from '../focusHistory'

const SERVER_KEY = 'todo-sticky-cloud-server-v1'
const BRIEFS_KEY = 'todo-sticky-sync-briefs-v1:'
const OWNER_KEY = 'todo-sticky-cloud-owner-v1'
function rememberedServer(kbPath: string): string {
  const explicit = stored(SERVER_KEY)
  if (explicit) return explicit
  const owner = stored(OWNER_KEY)
  if (!owner || !kbPath) return ''
  // Earlier local builds used a compiled default without saving it. Recover
  // only a unique, enabled origin already bound to this owner and folder.
  try {
    const prefix = `todo-sticky-cloud-v1:${owner}:`, suffix = ':' + kbPath, origins = new Set<string>()
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix) && key.endsWith(suffix) && metadata(key).enabled) origins.add(syncServerUrl(key.slice(prefix.length, -suffix.length)))
    }
    return origins.size === 1 ? [...origins][0] : ''
  } catch { return '' }
}
interface Metadata {
  enabled: boolean
  baseline: Record<string, SyncBaseline>
  pending: Record<string, { mutationId: string; fingerprint: string; expectedRevision: number }>
  conflicts: SyncRecoveryEntry[]
}
interface Hooks {
  kbPath: string
  migratedFolder?: string
  ready: boolean
  blocked: boolean
  focusActive?: boolean
  changeKey: string
  flush: () => Promise<void>
  reload: () => Promise<unknown>
  goals: { targets: GoalItem[]; recurring: GoalItem[] }
  missions: StarFocusMissionRecord[]
  applyGoals: (value: { targets: GoalItem[]; recurring: GoalItem[] }) => void | Promise<void>
  applyMission: (value: StarFocusMissionRecord | null, id: string) => Promise<void>
}
function hasDraftEditor(): boolean {
  const editor = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('textarea:focus,input:not([type=checkbox]):not([type=radio]):focus,[contenteditable=true]:focus')
  return Boolean(editor && (editor.value ?? editor.textContent ?? '').trim())
}
interface KnownAccount { uid: string; email: string | null; displayName: string | null }
const KNOWN_ACCOUNT_KEY = 'todo-sticky-known-account-v1:'
function readKnownAccount(server: string): KnownAccount | null {
  if (!server) return null
  try { const value = JSON.parse(localStorage.getItem(KNOWN_ACCOUNT_KEY + server) ?? 'null'); return typeof value?.uid === 'string' ? value : null }
  catch { return null }
}
function rememberKnownAccount(server: string, user: User | null): KnownAccount | null {
  const value = user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null
  try {
    if (value) localStorage.setItem(KNOWN_ACCOUNT_KEY + server, JSON.stringify(value))
    else localStorage.removeItem(KNOWN_ACCOUNT_KEY + server)
  } catch { /* Display hint only. */ }
  return value
}
/** Network trouble that a later retry can fix, as opposed to errors that need a person. */
export function connectionProblem(cause: unknown): 'offline' | 'unavailable' | null {
  const status = (cause as { status?: unknown })?.status
  const code = (cause as { code?: unknown })?.code
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || code === 'auth/network-request-failed' || cause instanceof TypeError) return 'offline'
  if ((cause as { name?: unknown })?.name === 'AbortError') return 'unavailable'
  if (typeof status === 'number' && (status === 408 || status === 429 || status >= 500)) return 'unavailable'
  return null
}
function stored(key: string): string { try { return localStorage.getItem(key) ?? '' } catch { return '' } }
function metadata(key: string): Metadata {
  const raw = localStorage.getItem(key)
  if (!raw) return { enabled: false, baseline: {}, pending: {}, conflicts: [] }
  const value = JSON.parse(raw)
  if (!value || typeof value.enabled !== 'boolean' || !value.baseline || !value.pending || !Array.isArray(value.conflicts)) throw new Error(ui("Sync metadata needs recovery. Local tasks have not been changed."))
  return value
}
function baseline(record: CloudRecord, payloadSchemaVersion: number): SyncBaseline {
  return { revision: record.revision, payload: record.payload, deleted: record.deleted, payloadSchemaVersion }
}

export function useCloudSync(hooks: Hooks) {
  const hooksRef = useRef(hooks); hooksRef.current = hooks
  const [server, setServer] = useState(() => {
    const current=rememberedServer(hooks.kbPath)||import.meta.env.VITE_SYNC_SERVER_URL||(stored(OWNER_KEY) ? '' : DIANE_SHARED_ORIGIN)
    if(typeof __STICKY_SHARED_CUTOVER__==='undefined'||!__STICKY_SHARED_CUTOVER__||stored('todo-sticky-diane-service-cutover-v1'))return current
    const next=selectedSharedServiceOrigin(current,true)
    try{
      if(next!==current){localStorage.setItem('todo-sticky-previous-service-v1',current);localStorage.setItem(SERVER_KEY,next)}
      if(next!==current||next==='https://dear-diane-202610-api.web.app')localStorage.setItem('todo-sticky-diane-service-cutover-v1','applied')
      return next
    }catch{return current}
  })
  const [auth, setAuth] = useState<Auth | null>(null)
  const [identityReady,setIdentityReady] = useState(false)
  // The account this device last saw signed in. It keeps the account shown
  // (never a sign-in prompt) while the saved session restores or the service
  // is unreachable. Only a confirmed signed-out state clears it.
  const [knownAccount, setKnownAccount] = useState<KnownAccount | null>(() => readKnownAccount(server))
  const [connectAttempt, setConnectAttempt] = useState(0)
  const [user, setUser] = useState<User | null>(null)
  const [busy, setBusy] = useState(false)
  const [background, setBackground] = useState(false)
  const foreground = useRef(false)
  const [progress, setProgress] = useState<SyncProgress | null>(null)
  const progressRef = useRef<SyncProgress | null>(null)
  const report = useCallback((stage: string, update: Partial<SyncProgress> = {}) => {
    progressRef.current = nextSyncProgress(progressRef.current, stage, update)
    if (foreground.current) setProgress(progressRef.current)
  }, [])
  const advance = useCallback(() => {
    const current = progressRef.current
    if (current) report(current.stage, { detail: current.detail, page: current.page, completed: current.completed + 1 })
  }, [report])
  const [applying, setApplying] = useState(false)
  const [connection, setConnection] = useState<'online' | 'offline' | 'unavailable'>('online')
  const failures = useRef(0)
  const retryAt = useRef(0)
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>()
  useEffect(() => () => clearTimeout(retryTimer.current), [])
  const [signingIn, setSigningIn] = useState(false)
  const [enabled, setEnabled] = useState(false)
  // Whether the sync host can store task briefs (finish.brief). Hosts say so with `briefs: true` on
  // their sync responses; a missing flag means no. Remembered per host so the brief does not flicker.
  const [hostBriefs, setHostBriefs] = useState(() => stored(BRIEFS_KEY + server) === '1')
  useEffect(() => { setHostBriefs(stored(BRIEFS_KEY + server) === '1') }, [server])
  const noteBriefs = useCallback((response: any) => {
    const value = response?.briefs === true
    setHostBriefs(value)
    try { if (value) localStorage.setItem(BRIEFS_KEY + server, '1'); else localStorage.removeItem(BRIEFS_KEY + server) } catch {}
  }, [server])
  const [message, setMessage] = useState('Not signed in')
  const [error, setError] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<SyncAction[]>([])
  const [recovery, setRecovery] = useState<SyncRecoveryEntry[]>([])
  const [acknowledged, setAcknowledged] = useState<{ key: string; change: string } | null>(null)
  const [lastSynced, setLastSynced] = useState<string | null>(null)
  const acknowledgedRef = useRef(acknowledged); acknowledgedRef.current = acknowledged
  const remoteSnapshot = useRef<{key:string;schema:number;focusDetails:boolean;generation:string;records:CloudRecord[]}|null>(null)
  // When nothing changed here or in the cloud, a check skips reading all local history; a full pass
  // still runs after 20 quick checks (about five minutes) so edits made outside the app are uploaded.
  const quickChecks = useRef(0)
  const running = useRef(false)
  const waitingForEdit = useRef(false)
  const followUp = useRef(false)
  const localRaceRetries = useRef(0)
  const followUpTimer = useRef<ReturnType<typeof setTimeout> | undefined>()
  const signInController = useRef<AbortController | null>(null)
  const epoch = useRef(0)
  const key = auth && user ? `todo-sticky-cloud-v1:${auth.app.options.projectId}:${user.uid}:${server}:${hooks.kbPath}` : ''
  const owner = auth && user ? `${auth.app.options.projectId}:${user.uid}` : ''
  const keyRef = useRef(key); keyRef.current = key

  useEffect(() => { if (!server) { const recovered = rememberedServer(hooks.kbPath); if (recovered) setServer(recovered) } }, [server, hooks.kbPath])

  useEffect(() => {
    epoch.current++
    let disposed = false
    let unsubscribe: (() => void) | undefined
    setIdentityReady(!server); setAuth(null); setUser(null); setEnabled(false); setConflicts([]); setKnownAccount(readKnownAccount(server))
    if (server) void connectAccount(server,hooks.kbPath).then(result => {
      if (disposed) return
      if (!stored(SERVER_KEY)) localStorage.setItem(SERVER_KEY, server)
      setAuth(result)
      unsubscribe = onAuthStateChanged(result, value => {
        if (disposed) return
        epoch.current++; setUser(value); setIdentityReady(true)
        setKnownAccount(rememberKnownAccount(server, value))
      })
    }).catch(cause => {
      if (disposed) return
      setIdentityReady(true)
      // Unreachable service: a calm offline state, never an error or a sign-in prompt.
      const reach = connectionProblem(cause)
      if (reach) { setConnection(reach); setMessage(reach === 'offline' ? ui("Offline. Changes are saved here and sync when you reconnect.") : ui("The sync service is not responding. Retrying automatically.")) }
      else setError(cause.message)
    })
    return () => { disposed = true; unsubscribe?.(); signInController.current?.abort() }
  }, [server, connectAttempt])

  // Reconnect the account service as soon as the network returns.
  useEffect(() => {
    if (auth || connection === 'online' || !server) return
    const retry = () => { setConnection('online'); setConnectAttempt(value => value + 1) }
    window.addEventListener('online', retry)
    const timer = setInterval(retry, 60_000)
    return () => { window.removeEventListener('online', retry); clearInterval(timer) }
  }, [auth, connection, server])

  useEffect(() => {
    epoch.current++
    setConflicts([])
    if (!key) { setEnabled(false); setRecovery([]); return }
    try { const saved = metadata(key); setEnabled(saved.enabled); setRecovery(saved.conflicts) } catch (cause) { setError(String(cause)); setEnabled(false) }
  }, [key])

  const configure = useCallback((value: string) => {
    try {
      if (running.current || signingIn) throw new Error(ui("Wait for the current account operation to finish."))
      const url = syncServerUrl(value)
      localStorage.setItem(SERVER_KEY, url)
      setServer(url); setConnectAttempt(value => value + 1); setError(null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
  }, [signingIn])

  const login = useCallback(async () => {
    if (!auth || signingIn) return
    setSigningIn(true); setError(null); setMessage(server === DIANE_SHARED_ORIGIN ? ui("Waiting for sign-in…") : ui("Waiting for Google"))
    const controller = new AbortController(); signInController.current = controller
    try { await googleSignIn(server, auth, controller.signal, hooks.kbPath); setMessage(ui("Signed in")); setConnectAttempt(value=>value+1) }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { setSigningIn(false); signInController.current = null }
  }, [auth, signingIn, server, hooks.kbPath])

  const logout = useCallback(async () => {
    if (!auth || running.current) return
    signInController.current?.abort()
    try {
      if (key) { const meta = metadata(key); meta.enabled = false; localStorage.setItem(key, JSON.stringify(meta)) }
      const uid = auth.currentUser?.uid
      await signOut(auth); setEnabled(false); setMessage(ui("Signed out"))
      // Meeting follow-ups saved on this device belong to the account that signed out; other accounts keep theirs.
      if (uid) forgetMeetingFollowups(uid)
    } catch (cause) { setError(String(cause)) }
  }, [auth, key])

  const toggleEnabled = useCallback((value: boolean) => {
    if (!key || !owner || running.current) return false
    try {
      const linked = localStorage.getItem(OWNER_KEY)
      if (value && linked && linked !== owner) throw new Error(ui("These local notes belong to another account. Sign in with the original account, or use a separate app data profile."))
      // Bind before storing enablement; a failed write must never leave an unbound upload.
      if (value) localStorage.setItem(OWNER_KEY, owner)
      const meta = metadata(key); meta.enabled = value
      localStorage.setItem(key, JSON.stringify(meta)); setEnabled(value); setError(null)
      setMessage(value ? ui("Sync on") : ui("Sync paused"))
      return true
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); return false }
  }, [key, owner])

  const snapshot = useCallback(async (reading?: () => void, recordKey?: string, focusDetails = true) => {
    await hooksRef.current.flush(); await waitForPendingWrites()
    reading?.()
    const data = !recordKey || recordKey.startsWith('day:')
      ? await api.extractTaskApi({ ...(recordKey ? { date: recordKey.slice(4) } : { all: true }), canonicalDates: true })
      : { dates: [] }
    const local: Record<string, SyncPayload> = Object.fromEntries(data.dates.map(day => ['day:' + day.date, { date: day.date, tasks: day.tasks }]))
    local.goals = { targets: hooksRef.current.goals.targets, recurring: hooksRef.current.goals.recurring }
    for (const mission of hooksRef.current.missions) local['focus:' + mission.id] = syncMission(mission, focusDetails)
    return local
  }, [])

  const synchronize = useCallback(async (resolution?: { key: string; choice?: 'local' | 'cloud'; choices?: MergeChoices; fingerprint: string }, manual = false) => {
    const changeAtStart = hooksRef.current.changeKey
    if (!user || !auth || !key || !hooksRef.current.ready) return
    if (!manual && !resolution && Date.now() < retryAt.current) return
    if (!enabled && (!manual || !toggleEnabled(true))) return
    if (running.current) { followUp.current = true; return }
    if (hooksRef.current.blocked) { setMessage(ui("Waiting for current task")); return }
    if (hasDraftEditor()) { waitingForEdit.current = true; setMessage(ui("Waiting for editing to finish")); return }
    waitingForEdit.current = false
    followUp.current = false
    foreground.current = manual || Boolean(resolution)
    if (foreground.current) localRaceRetries.current = 0
    running.current = true; setBusy(true); setBackground(!foreground.current); setError(null)
    progressRef.current = null; report('Checking account')
    const generation = epoch.current
    const assertCurrent = () => { if (generation !== epoch.current || keyRef.current !== key || auth.currentUser?.uid !== user.uid) throw new Error(ui("Account or task folder changed; sync stopped safely.")) }
    const localChanged = () => {
      followUp.current = localRaceRetries.current++ === 0
      setMessage(followUp.current ? ui("Local notes changed; checking again") : ui("Local notes changed; retrying on the next check"))
    }
    let pulled = false
    let deferredFocus = false
    try {
      if (localStorage.getItem(OWNER_KEY) !== owner) throw new Error(ui("Enable sync to link these notes to this account."))
      const meta = metadata(key)
      let savedMetadata = JSON.stringify(meta)
      const persist = () => {
        assertCurrent()
        const value = JSON.stringify(meta)
        if (value !== savedMetadata) { localStorage.setItem(key, value); savedMetadata = value }
      }
      const token = await user.getIdToken()
      assertCurrent()
      const serviceConfig = await requestJson(server, '/v1/config')
      const payloadSchemaVersion = goalPlanningSupported(serviceConfig) ? 2 : 1
      assertCurrent()
      let cached = remoteSnapshot.current?.key === key && remoteSnapshot.current.schema === payloadSchemaVersion ? remoteSnapshot.current : null
      const queryOptions: Record<string, string> = payloadSchemaVersion === 2 ? { schemaVersion: '2', focusDetails: 'true' } : {}
      if (cached && !manual && !resolution && quickChecks.current < 20
        && acknowledgedRef.current?.key === key && acknowledgedRef.current.change === changeAtStart) {
        const query = new URLSearchParams({ ifGeneration: cached.generation, ...queryOptions })
        const quick = await requestJson(server, '/v1/sync?' + query.toString(), {}, token)
        assertCurrent()
        noteBriefs(quick)
        if ((payloadSchemaVersion === 2 && quick.focusDetails === true) !== cached.focusDetails) cached = null
        if (cached && quick.notModified === true && quick.generation === cached.generation && !quick.nextCursor && hooksRef.current.changeKey === changeAtStart) {
          quickChecks.current++
          localRaceRetries.current = 0
          failures.current = 0; retryAt.current = 0; setConnection('online')
          setLastSynced(new Date().toISOString())
          setMessage(ui("Up to date"))
          return
        }
      }
      const nativeKbPath = await invoke<string>('cloud_task_folder')
      const moved = hooksRef.current.migratedFolder
      if (moved && moved !== nativeKbPath) throw new Error(ui("Account or task folder changed; sync stopped safely."))
      report('Saving local edits')
      const local = await snapshot(() => report('Reading local history'))
      if (payloadSchemaVersion === 1 && (Object.values(local).some(hasGoalPlanningMetadata)
        || Object.values(meta.baseline).some(item => hasGoalPlanningMetadata(item.payload)))) {
        throw new Error(ui("Update the sync service to sync goal plans. Your goals and tasks remain saved on this device."))
      }
      const cloud: CloudRecord[] = []
      let cursor: string | null = null
      const cursors = new Set<string>()
      let pageNumber = 0
      let observedGeneration: string | null = null
      let generationAvailable = true
      let focusDetails = false
      for (;;) {
        report('Reading cloud', { page: ++pageNumber })
        const parameters = new URLSearchParams(queryOptions)
        if (cursor) parameters.set('after', cursor)
        else if (cached) parameters.set('ifGeneration',cached.generation)
        const query = parameters.toString()
        const page = await requestJson(server, '/v1/sync' + (query ? '?' + query : ''), {}, token)
        assertCurrent()
        noteBriefs(page)
        if (page.schemaVersion !== 1) throw new Error(ui("The sync service version is incompatible."))
        if (payloadSchemaVersion === 2 && page.payloadSchemaVersion !== 2) throw new Error(ui("The sync service did not return goal plans. Sync stopped before changing local data."))
        const offersDetails = payloadSchemaVersion === 2 && page.focusDetails === true
        if (cursor && offersDetails !== focusDetails) throw new Error(ui("Cloud records changed during paging. Sync again; local notes are unchanged."))
        focusDetails = offersDetails
        if (page.notModified && cached && !cursor && cached.focusDetails !== focusDetails) {
          // An upgrade may change the projection without changing any record revisions.
          cached = null
          pageNumber = 0
          continue
        }
        if(page.notModified===true){
          if(!cached||cursor||page.generation!==cached.generation||page.nextCursor)throw new Error(ui("The conditional sync response is incompatible."))
          cloud.push(...validateRecords(JSON.parse(JSON.stringify(cached.records))));observedGeneration=cached.generation;break
        }
        if(typeof page.generation==='string'&&/^[a-f0-9]{64}$/.test(page.generation)){
          if(observedGeneration&&observedGeneration!==page.generation)throw new Error(ui("Cloud records changed during paging. Sync again; local notes are unchanged."))
          observedGeneration=page.generation
        }else generationAvailable=false
        cloud.push(...validateRecords(page.records))
        cursor = page.nextCursor ?? null
        if (cursor && (typeof cursor !== 'string' || cursors.has(cursor))) throw new Error(ui("The sync service returned an invalid page cursor."))
        if (!cursor) break
        cursors.add(cursor)
      }
      validateRecords(cloud)
      remoteSnapshot.current=generationAvailable&&observedGeneration?{key,schema:payloadSchemaVersion,focusDetails,generation:observedGeneration,records:JSON.parse(JSON.stringify(cloud))}:null
      if (!focusDetails) {
        // Compare like projections on legacy hosts. Keep measured history intact on disk.
        for (const [name, value] of Object.entries(local)) if (value && name.startsWith('focus:')) local[name] = legacyMission(value)
        for (const [name, base] of Object.entries(meta.baseline)) if (base.payload && name.startsWith('focus:')) base.payload = legacyMission(base.payload)
        for (const item of cloud) if (item.payload && item.key.startsWith('focus:')) item.payload = legacyMission(item.payload)
      }
      if (payloadSchemaVersion === 2) {
        for (const remote of cloud) {
          const original = local[remote.key] ?? null
          const migrated = migrateGoalMetadata(original, remote, meta.baseline[remote.key])
          if (migrated.baseline === meta.baseline[remote.key]) continue
          if (canonical(migrated.local) !== canonical(original)) {
            if (hasDraftEditor()) { waitingForEdit.current = true; setMessage(ui("Waiting for editing to finish")); return }
            report('Restoring goal links', { detail: syncRecordLabel(remote.key) })
            setApplying(true)
            await yieldSyncUi()
            const latest = await snapshot(undefined, remote.key)
            assertCurrent()
            if (canonical(latest[remote.key] ?? null) !== canonical(original)) { localChanged(); return }
            if (remote.key.startsWith('day:')) {
              await invoke('cloud_apply_day', { date: remote.key.slice(4), tasks: migrated.local!.tasks,
                expectedTasks: original?.tasks ?? [], expectedKbPath: nativeKbPath })
              pulled = true
            } else if (remote.key === 'goals') {
              await hooksRef.current.applyGoals(migrated.local as unknown as Hooks['goals'])
            }
            await yieldSyncUi(); await waitForPendingWrites()
            local[remote.key] = migrated.local
          }
          if (migrated.baseline) meta.baseline[remote.key] = migrated.baseline
        }
      }
      persist()
      if (pulled) { await hooksRef.current.reload(); pulled = false }
      setApplying(false)
      report('Comparing changes')
      const actions = reconcile(local, cloud, meta.baseline)
      // A failed, durably prepared upload is already an accepted decision.
      // Resume it only while both the local bytes and remote revision match.
      for (const action of actions) {
        const pending = meta.pending[action.key]
        if (action.kind === 'conflict' && pending && pending.fingerprint === canonical(action.local) && pending.expectedRevision === action.remote?.revision) action.kind = 'push'
      }
      // Finish all HTTP writes before local changes lock the editor.
      actions.sort((a, b) => Number(a.kind === 'pull') - Number(b.kind === 'pull'))
      const pendingConflicts = actions.filter(action => action.kind === 'conflict')
      let preserved = false
      for (const action of actions.filter(item => item.kind === 'conflict' || item.kind === 'merge')) preserved = preserveConflict(meta.conflicts, action) || preserved
      if (preserved) { persist(); setRecovery([...meta.conflicts]) }
      setConflicts(previous => canonical(previous) === canonical(pendingConflicts) ? previous : pendingConflicts)
      if (resolution && !reviewedConflictMatches(actions, resolution.key, resolution.fingerprint)) {
        setConflicts(pendingConflicts)
        throw new Error(ui("Conflict changed. Review again."))
      }
      // Already-equal records only need a checkpoint when their baseline changed.
      for (const action of actions.filter(item => item.kind === 'ack')) {
        if (action.remote) meta.baseline[action.key] = baseline(action.remote, payloadSchemaVersion)
        delete meta.pending[action.key]
      }
      persist()
      const changes = actions.filter(action => action.kind !== 'ack')
      report('Comparing changes', { total: changes.length, completed: 0 })
      const unresolved: SyncAction[] = []
      for (const action of changes) {
        assertCurrent()
        const detail = syncRecordLabel(action.key)
        report('Checking changes', { detail })
        if (action.kind === 'conflict' && resolution?.key === action.key) {
          // Both reviewed copies were durably saved before any version is applied.
          if (action.merge) {
            const choices = resolution.choices ?? Object.fromEntries(action.merge.issues.map(issue => [issue.path, resolution.choice!]))
            if (action.merge.issues.some(issue => !['local', 'cloud'].includes(choices[issue.path])) || Object.keys(choices).some(path => !action.merge!.issues.some(issue => issue.path === path))) throw new Error(ui("Choose a version for each conflicting item."))
            action.merge = mergeSyncPayload(action.key, action.ancestor, action.local, action.remote?.deleted ? null : action.remote?.payload ?? null, Boolean(action.hasAncestor), choices, action.atomicTasks)
            action.kind = 'merge'
          } else action.kind = resolution.choice === 'local' ? 'push' : 'pull'
        }
        if (action.kind === 'conflict') { unresolved.push(action); advance(); continue }
        let upload = action.local
        if (action.kind === 'merge') {
          if (hasDraftEditor()) { waitingForEdit.current = true; setMessage(ui("Waiting for editing to finish")); return }
          if (action.key.startsWith('focus:') && hooksRef.current.focusActive) { deferredFocus = true; continue }
          upload = action.merge!.payload
          validateRecords([{ ...action.remote!, payload: upload, deleted: upload === null }])
          report('Combining changes', { detail })
          const latest = await snapshot(undefined, action.key, focusDetails)
          assertCurrent()
          if (hasDraftEditor()) { waitingForEdit.current = true; setMessage(ui("Waiting for editing to finish")); return }
          if (canonical(latest[action.key] ?? null) !== canonical(action.local)) { localChanged(); return }
          if (canonical(upload) !== canonical(action.local)) {
            setApplying(true)
            // Merge locally and durably before sending a revision-guarded upload.
            if (action.key.startsWith('day:')) {
              await invoke('cloud_apply_day', { date: action.key.slice(4), tasks: upload?.tasks ?? [], expectedTasks: action.local?.tasks ?? [], expectedKbPath: nativeKbPath }); pulled = true
            } else if (action.key === 'goals') await hooksRef.current.applyGoals(upload as unknown as Hooks['goals'] ?? { targets: [], recurring: [] })
            else await hooksRef.current.applyMission(upload as unknown as StarFocusMissionRecord | null, action.key.slice(6))
            await waitForPendingWrites(); await yieldSyncUi()
            if (pulled) { await hooksRef.current.reload(); pulled = false }
            setApplying(false)
          }
          if (action.remote && canonical(upload) === canonical(action.remote.payload)) {
            meta.baseline[action.key] = baseline(action.remote, payloadSchemaVersion)
            delete meta.pending[action.key]; persist(); advance(); continue
          }
        }
        if (action.kind === 'push' || action.kind === 'merge') {
          report('Uploading', { detail })
          const fingerprint = canonical(upload)
          const revision = action.remote?.revision ?? 0
          let pending = meta.pending[action.key]
          if (!pending || pending.fingerprint !== fingerprint || pending.expectedRevision !== revision) {
            pending = { mutationId: crypto.randomUUID(), fingerprint, expectedRevision: revision }
            meta.pending[action.key] = pending; persist()
          }
          remoteSnapshot.current=null
          const result = await requestJson(server, '/v1/sync/' + encodeURIComponent(action.key), {
            method: 'PUT', body: JSON.stringify({ expectedRevision: revision, mutationId: pending.mutationId, deleted: upload === null, payload: upload,
              ...(payloadSchemaVersion === 2 ? { schemaVersion: 2 } : {}),
              ...(focusDetails && action.key.startsWith('focus:') ? { focusDetails: true } : {}),
            }),
          }, token)
          assertCurrent()
          noteBriefs(result)
          const { briefs: _briefs, focusDetails: _details, ...acknowledged } = result ?? {}
          const record = validateRecords([acknowledged])[0]
          if (record.key !== action.key || canonical(record.payload) !== fingerprint) throw new Error(ui("The sync acknowledgement did not match the saved record."))
          meta.baseline[action.key] = baseline(record, payloadSchemaVersion); delete meta.pending[action.key]; persist(); advance()
          continue
        }
        // Only the short local-apply phase locks interaction. Never lock during HTTP requests.
        if (hasDraftEditor()) { waitingForEdit.current = true; setMessage(ui("Waiting for editing to finish")); return }
        // An active timer is device-local. It must only defer incoming history,
        // rather than blocking unrelated tasks/goals for the whole session.
        if (action.key.startsWith('focus:') && hooksRef.current.focusActive) { deferredFocus = true; continue }
        report('Applying downloads', { detail })
        setApplying(true)
        await yieldSyncUi()
        const latest = await snapshot(undefined, action.key, focusDetails)
        assertCurrent()
        if (canonical(latest[action.key] ?? null) !== canonical(action.local)) { localChanged(); return }
        const value = action.remote?.deleted ? null : action.remote?.payload ?? null
        if (action.key.startsWith('day:')) {
          const date = action.key.slice(4)
          await invoke('cloud_apply_day', { date, tasks: value === null ? [] : value.tasks, expectedTasks: action.local?.tasks ?? [], expectedKbPath: nativeKbPath })
          pulled = true
        } else if (action.key === 'goals') {
          await hooksRef.current.applyGoals(value as unknown as Hooks['goals'] ?? { targets: [], recurring: [] })
        } else await hooksRef.current.applyMission(value as unknown as StarFocusMissionRecord | null, action.key.slice(6))
        await yieldSyncUi()
        await waitForPendingWrites()
        if (action.remote) meta.baseline[action.key] = baseline(action.remote, payloadSchemaVersion)
        else delete meta.baseline[action.key]
        persist()
        advance()
      }
      assertCurrent()
      setConflicts(previous => canonical(previous) === canonical(unresolved) ? previous : unresolved)
      // Confirm a relocated notebook only after a successful authenticated full
      // comparison. Never put the receipt into the sync payload or block editing.
      if (moved && !deferredFocus && !unresolved.length && !Object.keys(meta.pending).length
        && hooksRef.current.changeKey === changeAtStart) {
        try {
          const proof = 'dockit-relocation-v1:' + key
          if (!localStorage.getItem(proof)) localStorage.setItem(proof, JSON.stringify({
            verifiedAt: new Date().toISOString(), records: cloud.length, changes: changes.length,
          }))
        } catch { /* Optional local receipt. */ }
      }
      quickChecks.current = 0
      localRaceRetries.current = 0
      failures.current = 0; retryAt.current = 0; clearTimeout(retryTimer.current); setConnection('online')
      setLastSynced(new Date().toISOString())
      if (deferredFocus) setAcknowledged(null)
      else if (!unresolved.length && hooksRef.current.changeKey === changeAtStart) setAcknowledged({ key, change: changeAtStart })
      setMessage(unresolved.length ? ui("{0} conflicts", [unresolved.length]) : deferredFocus ? ui("Focus history waits for session to finish") : hooksRef.current.changeKey !== changeAtStart && !pulled ? ui("Changes queued") : ui("Up to date"))
    } catch (cause) {
      if(remoteSnapshot.current?.key===key)remoteSnapshot.current=null
      const detail = cause instanceof Error ? cause.message : String(cause)
      const reach = !foreground.current ? connectionProblem(cause) : null
      // A host that cannot store briefs refuses the day; hide the brief and stop like any other refusal.
      if ((cause as { status?: unknown })?.status === 422 && detail.includes('task briefs')) noteBriefs(null)
      if (detail.includes('Local tasks changed during sync.')) localChanged()
      else if (reach) {
        // Offline or a briefly unavailable service: one calm status and
        // automatic retries that back off to five minutes. Sync retries now.
        failures.current++
        retryAt.current = Date.now() + Math.min(300_000, 5_000 * 3 ** (failures.current - 1))
        setConnection(reach); setError(null)
        setMessage(reach === 'offline' ? ui("Offline. Changes are saved here and sync when you reconnect.") : ui("The sync service is not responding. Retrying automatically."))
        clearTimeout(retryTimer.current)
        retryTimer.current = setTimeout(() => { retryAt.current = 0; void syncRef.current() }, retryAt.current - Date.now())
      } else if ((cause as { status?: unknown })?.status === 401 || (cause as { code?: unknown })?.code === 'auth/user-token-expired') {
        setError(ui("Sign in again to resume sync. Your notes stay on this device."))
      } else {
        const step = progressRef.current as SyncProgress | null
        setError(`${step?.stage ?? 'Sync'}${step?.detail ? ` (${step.detail})` : ''}: ${detail}`)
        setMessage(ui("Sync stopped"))
      }
    }
    finally {
      // Reload even after a later failure, so the editor never holds a stale pre-pull snapshot.
      try { if (pulled) await hooksRef.current.reload() } catch (cause) { setError(String(cause)) }
      setApplying(false); setBusy(false); setBackground(false); running.current = false; setProgress(null); progressRef.current = null
      if (followUp.current && keyRef.current === key) {
        clearTimeout(followUpTimer.current)
        followUpTimer.current = setTimeout(() => { void syncRef.current() }, 900)
      }
    }
  }, [user, auth, enabled, key, owner, server, snapshot, report, advance, toggleEnabled, noteBriefs])

  const exportRecovery = useCallback((filter?: { key: string; at?: string }) => {
    try {
      if (!key) return
      const copies = metadata(key).conflicts.filter(copy => !filter || (copy.key === filter.key && (!filter.at || copy.at === filter.at)))
      const blob = new Blob([JSON.stringify({ schemaVersion: 1, savedAt: new Date().toISOString(), conflicts: copies }, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = url; link.download = filter ? `todo-sticky-conflict-${filter.key.replace(/[^a-zA-Z0-9_-]/g, '-')}.json` : 'todo-sticky-sync-recovery.json'
      link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) { setError(String(cause)) }
  }, [key])

  const syncRef = useRef(synchronize); syncRef.current = synchronize
  useEffect(() => { localRaceRetries.current = 0; return () => { clearTimeout(followUpTimer.current); followUp.current = false } }, [key])
  useEffect(() => {
    if (!enabled || !hooks.ready || hooks.blocked) return
    const timeout = setTimeout(() => { void syncRef.current() }, 900)
    return () => clearTimeout(timeout)
  }, [enabled, hooks.ready, hooks.blocked, hooks.changeKey, hooks.focusActive, key])
  useEffect(() => {
    if (!enabled) return
    // synchronize itself protects nonempty drafts. Empty focused capture must
    // not suppress discovery of remote edits or the online/resume retry.
    const refresh = () => { if (document.visibilityState !== 'hidden') void syncRef.current() }
    // Coming back online or to the window skips the backoff.
    const reconnect = () => { retryAt.current = 0; refresh() }
    const timer = setInterval(refresh, 15_000)
    const afterEdit = () => { if (document.visibilityState !== 'hidden' && (waitingForEdit.current || acknowledgedRef.current?.change !== hooksRef.current.changeKey)) void syncRef.current() }
    const editTimer = { current: undefined as ReturnType<typeof setTimeout> | undefined }
    const edited = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null
      if (!target?.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]),[contenteditable=true]')) return
      clearTimeout(editTimer.current); editTimer.current = setTimeout(afterEdit, 900)
    }
    document.addEventListener('focusout', edited)
    document.addEventListener('visibilitychange', reconnect)
    window.addEventListener('online', reconnect); window.addEventListener('focus', reconnect)
    return () => { clearInterval(timer); clearTimeout(editTimer.current); document.removeEventListener('focusout', edited); document.removeEventListener('visibilitychange', reconnect); window.removeEventListener('online', reconnect); window.removeEventListener('focus', reconnect) }
  }, [enabled])

  // Local-only notes always keep briefs; synced notes only when the host can store them.
  const syncing = Boolean(server) && (user ? enabled : knownAccount !== null)
  const briefs = !syncing || hostBriefs
  return { briefs, identityReady, connection, knownAccount: user ? null : knownAccount, upToDate: acknowledged?.key === key && acknowledged?.change === hooks.changeKey && hooks.ready, server, configure, user, auth, connected: Boolean(auth), busy, background, progress, applying, signingIn, enabled, message, error, conflicts, recovery, lastSynced, login, logout, toggleEnabled, exportRecovery,
    reconnect: () => { setError(null); setConnectAttempt(value => value + 1) },
    cancelSignIn: () => signInController.current?.abort(), sync: () => synchronize(undefined, true), resolve: (key: string, choice: 'local' | 'cloud', fingerprint: string) => synchronize({ key, choice, fingerprint }), resolveItems: (key: string, choices: MergeChoices, fingerprint: string) => synchronize({ key, choices, fingerprint }) }
}
