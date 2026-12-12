import { ui } from '../interfaceLocale'
import { useCallback, useEffect, useRef, useState } from 'react'
import { canonical } from '../cloudSync'
import { validateGoalPlan } from '../projectPlanning'
import type { GoalCategory, GoalItem, GoalsState } from '../types'

const STORAGE_KEY = 'todo-sticky-goals-v1'

const defaultState: GoalsState = {
  sidebarCollapsed: true,
  targets: [],
  recurring: [],
}

let itemCounter = 0

function newGoalId() {
  return `goal_${Date.now()}_${itemCounter++}`
}

function normalizeItem(item: unknown): GoalItem | null {
  if (!item || typeof item !== 'object') return null

  const candidate = item as Partial<GoalItem>
  if (typeof candidate.id !== 'string' || typeof candidate.text !== 'string') return null
  if (candidate.plan !== undefined) {
    if (!Array.isArray(candidate.plan) || candidate.plan.length > 200) return null
    const ids = new Set<string>()
    for (const step of candidate.plan) {
      if (!step || typeof step.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(step.id)
        || ids.has(step.id) || typeof step.text !== 'string' || !step.text.trim() || step.text.length > 5000) return null
      ids.add(step.id)
    }
  }

  return {
    id: candidate.id,
    text: candidate.text,
    done: Boolean(candidate.done),
    ...(candidate.plan !== undefined ? { plan: candidate.plan.map(step => ({ id: step.id, text: step.text })) } : {}),
  }
}

function normalizeState(value: unknown): GoalsState {
  if (!value || typeof value !== 'object') return defaultState

  const candidate = value as Partial<GoalsState>
  const targets = Array.isArray(candidate.targets)
    ? candidate.targets.map(normalizeItem).filter((item): item is GoalItem => item !== null)
    : []
  const recurring = Array.isArray(candidate.recurring)
    ? candidate.recurring.map(normalizeItem).filter((item): item is GoalItem => item !== null)
    : []

  return {
    sidebarCollapsed: typeof candidate.sidebarCollapsed === 'boolean'
      ? candidate.sidebarCollapsed
      : defaultState.sidebarCollapsed,
    targets,
    recurring,
  }
}

interface StoredGoals {
  state: GoalsState
  unreadable: string | null
  readFailed: boolean
}

function readStoredState(): StoredGoals {
  if (typeof window === 'undefined') return { state: defaultState, unreadable: null, readFailed: false }
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { state: defaultState, unreadable: null, readFailed: false }
    const parsed = JSON.parse(raw)
    const normalized = normalizeState(parsed)
    const invalid = !parsed || typeof parsed !== 'object' || Array.isArray(parsed)
      || ['targets', 'recurring'].some(category => parsed[category] !== undefined
        && (!Array.isArray(parsed[category]) || parsed[category].some((item: unknown) => !normalizeItem(item))))
    return { state: normalized, unreadable: invalid ? raw : null, readFailed: false }
  } catch (error) {
    console.error('Failed to read long-term sidebar state:', error)
    return { state: defaultState, unreadable: raw, readFailed: raw === null }
  }
}

export function useGoals() {
  const [stored] = useState<StoredGoals>(() => readStoredState())
  const [state, setState] = useState<GoalsState>(stored.state)
  const stateRef = useRef(state); stateRef.current = state
  const [storageError, setStorageError] = useState<string | null>(null)
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(stored.unreadable
    ? 'Some saved goals could not be read. Their original data is being kept for recovery.' : null)
  const recoveryKey = useRef<string | null>(null)

  const save = useCallback(() => {
    if (stored.readFailed) {
      setStorageError(ui("Saved goals could not be read. New edits are only in this window; existing saved data has not been replaced."))
      return
    }
    try {
      // A corrupt payload must never be replaced until its exact bytes have a
      // separate durable copy. A quota/write failure leaves the original intact.
      if (stored.unreadable !== null && recoveryKey.current === null) {
        const base = `${STORAGE_KEY}-recovery-${Date.now()}`
        let key = base
        for (let suffix = 1; window.localStorage.getItem(key) !== null; suffix += 1) key = `${base}-${suffix}`
        window.localStorage.setItem(key, stored.unreadable)
        recoveryKey.current = key
        setRecoveryNotice(ui("Some saved goals could not be read. A recovery copy of the original data was saved on this device."))
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setStorageError(null)
    } catch (error) {
      console.error('Failed to persist long-term sidebar state:', error)
      setStorageError(ui("Goals could not be saved. Your current edits stay in this window. Retry when storage is available."))
    }
  }, [state, stored])

  useEffect(() => {
    save()
  }, [save])

  const addGoal = useCallback((category: GoalCategory, text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    setState(prev => ({
      ...prev,
      [category]: [
        ...prev[category],
        {
          id: newGoalId(),
          text: trimmed,
          done: false,
        },
      ],
    }))
  }, [])

  const updateGoal = useCallback((category: GoalCategory, goalId: string, text: string) => {
    const trimmed = text.trim()

    setState(prev => ({
      ...prev,
      [category]: trimmed
        ? prev[category].map(goal => (
          goal.id === goalId
            ? { ...goal, text: trimmed }
            : goal
        ))
        : prev[category].filter(goal => goal.id !== goalId),
    }))
  }, [])

  const deleteGoal = useCallback((category: GoalCategory, goalId: string) => {
    setState(prev => ({
      ...prev,
      [category]: prev[category].filter(goal => goal.id !== goalId),
    }))
  }, [])

  /** Undo of a delete: puts the item back where it was, unless it already returned. */
  const restoreGoal = useCallback((category: GoalCategory, item: GoalItem, index: number) => {
    setState(prev => prev[category].some(goal => goal.id === item.id) ? prev : ({
      ...prev,
      [category]: [...prev[category].slice(0, index), item, ...prev[category].slice(index)],
    }))
  }, [])

  const toggleGoal = useCallback((category: GoalCategory, goalId: string) => {
    setState(prev => ({
      ...prev,
      [category]: prev[category].map(goal => (
        goal.id === goalId
          ? { ...goal, done: !goal.done }
          : goal
      )),
    }))
  }, [])

  const toggleSidebar = useCallback(() => {
    setState(prev => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }))
  }, [])

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setState(prev => (
      prev.sidebarCollapsed === collapsed
        ? prev
        : { ...prev, sidebarCollapsed: collapsed }
    ))
  }, [])

  const applyCloudGoals = useCallback((value: { targets: GoalItem[]; recurring: GoalItem[] }) => {
    if (stored.readFailed || (stored.unreadable !== null && recoveryKey.current === null)) {
      throw new Error(ui("Recover the saved goals before applying cloud changes."))
    }
    if (!value || !Array.isArray(value.targets) || !Array.isArray(value.recurring)
      || [...value.targets, ...value.recurring].some(item => !normalizeItem(item) || typeof item.done !== 'boolean')) {
      throw new Error(ui("The sync service returned invalid goals. Local goals are unchanged."))
    }
    const next = { ...state, targets: value.targets, recurring: value.recurring }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    setState(next)
    setStorageError(null)
  }, [state, stored])

  const saveProject = useCallback((before: GoalItem, after: GoalItem) => {
    if (stored.readFailed || (stored.unreadable !== null && recoveryKey.current === null)) throw new Error(ui("Recover saved goals before editing this project."))
    const current = stateRef.current
    const existing = current.targets.find(goal => goal.id === before.id)
    if (!existing) throw new Error(ui("This project was removed."))
    if (canonical(existing) === canonical(after)) return
    if (existing.done) throw new Error(ui("Reopen this project before editing."))
    if (canonical(existing) !== canonical(before)) throw new Error(ui("The project changed. Refresh before saving."))
    validateGoalPlan(after.plan ?? [])
    if (!after.text.trim() || after.text.length > 5000 || after.id !== before.id) throw new Error(ui("Keep the project text within 1–5,000 characters."))
    const next = {...current,targets:current.targets.map(goal=>goal.id===after.id?after:goal)}
    try { window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next)) }
    catch { throw new Error(ui("Project changes were not saved. Retry when storage is available.")) }
    stateRef.current = next; setState(next); setStorageError(null)
  }, [stored])
  const currentProject = useCallback((id: string) => stateRef.current.targets.find(goal=>goal.id===id), [])

  return {
    saveProject, currentProject, storageError, recoveryNotice, retrySave: stored.readFailed ? undefined : save,
    sidebarCollapsed: state.sidebarCollapsed,
    targets: state.targets,
    recurring: state.recurring,
    addGoal,
    updateGoal,
    deleteGoal,
    restoreGoal,
    toggleGoal,
    toggleSidebar,
    setSidebarCollapsed,
    applyCloudGoals,
  }
}
