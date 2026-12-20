// Meeting follow-ups saved on this device for one account, so the review shows at once and offline.
// The copy holds the server's review list, cached previews, local skips and changes not yet sent.
import type { MynitExcerpt } from './mynitSource'

/** `project` is the meeting's project, spaces collapsed; "" or missing (an older host) when it has none. */
export type Review = { sequence?: number; cleared?: boolean; skipped?: number[]; project?: string; meeting_id: string; analysis_id: string; title: string; indices: number[]; count: number; reviewed_at: string }
export type Action = { text: string; todo_text?: string; owner?: string; due_date?: string; evidence: MynitExcerpt[]; pushed: boolean }
export type Preview = { todo_indices?: number[]; analysis_id: string; analysis_fingerprint: string; transcript_revision: number; actions: Action[] }
export type SavedPreview = Preview & { fetchedAt: number }
export type Skips = Record<string, number[]>
export type AddBody = {
  kind: 'tasks'; task_date: string; transcript_revision: number; analysis_fingerprint: string; request_id: string
  actions: { index: number; text: string; due_date: string | null }[]
}
/** A change already applied here and waiting to reach the server, sent in order. */
export type Op =
  | { kind: 'add'; key: string; meeting_id: string; body: AddBody }
  | { kind: 'clear'; key: string; meeting_id: string; through: number }
  | { kind: 'clearAll'; through: number }
  | { kind: 'skip'; key: string; meeting_id: string; analysis_id: string; skip: number[]; restore: number[] }
export type Copy = {
  v: 1; head: number | null; before: number | null; depth: number
  reviews: Review[]; previews: Record<string, SavedPreview>; skipped: Skips; pending: Op[]; savedAt: number
}

const copyKey = (owner: string) => 'dockit.meeting-followups.v1.' + owner
const legacySkipKey = (owner: string) => 'dockit.meeting-skips.v1.' + owner
// Owners signed out in this session: a component still unmounting must not write their copy back.
const forgotten = new Set<string>()

export const emptyCopy = (): Copy => ({ v: 1, head: null, before: null, depth: 1, reviews: [], previews: {}, skipped: {}, pending: [], savedAt: 0 })

const isObject = (value: unknown): value is Record<string, any> => !!value && typeof value === 'object' && !Array.isArray(value)
const isInt = (value: unknown): value is number => Number.isInteger(value)
const text = (value: unknown): value is string => typeof value === 'string'

function readSkips(value: unknown): Skips {
  const out: Skips = {}
  if (isObject(value)) for (const [key, list] of Object.entries(value))
    if (Array.isArray(list)) out[key] = list.filter(isInt)
  return out
}
function readOp(op: unknown): Op | undefined {
  if (!isObject(op)) return
  if (op.kind === 'add' && text(op.key) && text(op.meeting_id) && isObject(op.body) && text(op.body.request_id) && Array.isArray(op.body.actions)
      && op.body.actions.every((a: unknown) => isObject(a) && isInt(a.index))) return op as Op
  if (op.kind === 'clear' && text(op.key) && text(op.meeting_id) && isInt(op.through)) return op as Op
  if (op.kind === 'clearAll' && isInt(op.through)) return op as Op
  if (op.kind === 'skip' && text(op.key) && text(op.meeting_id) && text(op.analysis_id) && Array.isArray(op.skip) && op.skip.every(isInt)
      && Array.isArray(op.restore) && op.restore.every(isInt)) return op as Op
}

/** Reads the saved copy; `found` is false when this device has none yet. Folds in skips saved by the earlier format. */
export function readCopy(owner: string): { copy: Copy; found: boolean } {
  forgotten.delete(owner)
  let copy = emptyCopy(), found = false
  try {
    const value = JSON.parse(localStorage.getItem(copyKey(owner)) || 'null')
    if (isObject(value) && value.v === 1) {
      found = true
      const previews: Record<string, SavedPreview> = {}
      if (isObject(value.previews)) for (const [key, p] of Object.entries(value.previews))
        if (isObject(p) && Array.isArray(p.actions) && text(p.analysis_id)) previews[key] = { ...p, fetchedAt: Number(p.fetchedAt) || 0 } as SavedPreview
      copy = {
        v: 1,
        head: isInt(value.head) ? value.head : null,
        before: isInt(value.before) ? value.before : null,
        depth: isInt(value.depth) && value.depth > 0 ? value.depth : 1,
        reviews: Array.isArray(value.reviews) ? value.reviews.filter((r: unknown) => isObject(r) && text(r.meeting_id) && text(r.analysis_id) && Array.isArray(r.indices))
          .map((r: Review) => r.project === undefined || text(r.project) ? r : { ...r, project: undefined }) : [],
        previews,
        skipped: readSkips(value.skipped),
        pending: Array.isArray(value.pending) ? value.pending.map(readOp).filter((op: Op | undefined): op is Op => !!op) : [],
        savedAt: Number(value.savedAt) || 0,
      }
    }
  } catch { /* An unreadable copy is replaced by the next sync. */ }
  try {
    const legacy = localStorage.getItem(legacySkipKey(owner))
    if (legacy !== null) {
      const skipped = { ...copy.skipped }
      for (const [key, list] of Object.entries(readSkips(JSON.parse(legacy))))
        skipped[key] = [...new Set([...(skipped[key] ?? []), ...list])]
      copy = { ...copy, skipped }
      if (saveCopy(owner, copy)) localStorage.removeItem(legacySkipKey(owner))
    }
  } catch { /* The earlier skips stay where they are until storage works. */ }
  return { copy, found }
}

/** Projects match as the host's push does: case and repeated spaces ignored. "" means no project. */
export const projectKey = (project: unknown) => typeof project === 'string' ? project.replace(/\s+/g, ' ').trim().toLowerCase() : ''

export type ProjectGroup<T> = { key: string; label: string; items: T[] }
/**
 * Reviews of one project gather in a group placed where its most recent review is, labelled as written there.
 * Reviews without a project stay on their own, after the groups, in the order given.
 */
export function groupByProject<T>(items: T[], reviewOf: (item: T) => Review): { groups: ProjectGroup<T>[]; loose: T[] } {
  const groups = new Map<string, ProjectGroup<T> & { latest: Review }>(), loose: T[] = []
  const newer = (a: Review, b: Review) => (a.sequence ?? -Infinity) !== (b.sequence ?? -Infinity)
    ? (a.sequence ?? -Infinity) > (b.sequence ?? -Infinity) : (Date.parse(a.reviewed_at) || 0) > (Date.parse(b.reviewed_at) || 0)
  for (const item of items) {
    const review = reviewOf(item), key = projectKey(review.project)
    if (!key) { loose.push(item); continue }
    const group = groups.get(key)
    if (!group) groups.set(key, { key, label: review.project!.replace(/\s+/g, ' ').trim(), items: [item], latest: review })
    else {
      group.items.push(item)
      if (newer(review, group.latest)) { group.latest = review; group.label = review.project!.replace(/\s+/g, ' ').trim() }
    }
  }
  return { groups: [...groups.values()].map(({ key, label, items }) => ({ key, label, items })), loose }
}

/** Suggestions hidden for a review: skipped here, or on another device unless brought back here since. */
export function skipsOf(copy: Copy, review: Review): number[] {
  const key = review.meeting_id + '/' + review.analysis_id
  const restored = new Set<number>()
  for (const op of copy.pending) if (op.kind === 'skip' && op.key === key) {
    for (const i of op.restore) restored.add(i)
    for (const i of op.skip) restored.delete(i)
  }
  return [...new Set([...(copy.skipped[key] ?? []), ...(review.skipped ?? []).filter(i => !restored.has(i))])]
}

/** Saves the copy; returns false when storage is unavailable, and the caller keeps working in memory. */
export function saveCopy(owner: string, copy: Copy): boolean {
  if (forgotten.has(owner)) return false
  try { localStorage.setItem(copyKey(owner), JSON.stringify({ ...copy, savedAt: Date.now() })); return true }
  catch { return false }
}

/** Removes the meeting follow-ups saved for an account that signed out on this device. */
export function forgetMeetingFollowups(owner: string) {
  forgotten.add(owner)
  try { localStorage.removeItem(copyKey(owner)) } catch { /* Nothing to remove without storage. */ }
  try { localStorage.removeItem(legacySkipKey(owner)) } catch { /* Nothing to remove without storage. */ }
}
