// Browser harness for check-meeting-followups.cjs: MeetingMonitor beside a static Today list,
// with an in-page meeting-monitor server. Synthetic data only; no account or network is used.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { MeetingMonitor, forgetMeetingFollowups, type ReviewRequest } from '../../web/src/components/MeetingMonitor'
import { loadLanguage } from '../../web/src/interfaceLocale'
import '../../web/src/styles/sticky.css'
import '../../web/src/styles/shell-refinements.css'
import '../../web/src/styles/task-interactions.css'

type Action = { text: string; todo_text?: string; owner?: string; due_date?: string; evidence: { quote: string; segment_id: string; start_ms: number }[]; pushed: boolean }
type Meeting = { review: Record<string, unknown> & { meeting_id: string; sequence: number }; actions: Action[] }
const scenario = new URLSearchParams(location.search).get('scenario') || 'two'
const stamp = '2026-12-01T15:00:00Z'
const action = (text: string, extra: Partial<Action> = {}): Action =>
  ({ text, evidence: [{ quote: `We agreed: ${text.toLowerCase()}.`, segment_id: 's1', start_ms: 61000 }], pushed: false, ...extra })
const meeting = (meeting_id: string, sequence: number, title: string, actions: Action[], count = actions.length, extra: Record<string, unknown> = {}): Meeting =>
  ({ review: { sequence, meeting_id, analysis_id: meeting_id + '-a1', title, indices: actions.map((_, i) => i), count, reviewed_at: stamp, ...extra }, actions })
const inProject = (project: string | undefined, reviewed_at = stamp) => project === undefined ? { reviewed_at } : { project, reviewed_at }
const scenarios: Record<string, () => Meeting[]> = {
  two: () => [
    meeting('m1', 5, 'Launch planning', [
      action('Send the revised budget to Priya', { owner: 'You', due_date: '2026-12-04' }),
      action('Book the venue walkthrough'),
      // The analyzer's short title is the row; its fuller wording opens with the transcript.
      action('Draft the press note', { owner: 'Sam', todo_text: 'Draft the press note', text: 'Sam drafts the press note so legal can check it before launch' }),
    ]),
    meeting('m2', 4, 'Design review', [action('Share the updated mockups')]),
  ],
  none: () => [
    meeting('m3', 7, 'Weekly sync', [], 0),
    meeting('m4', 6, 'Retro', [action('Fix the flaky test', { pushed: true }), action('Write the notes', { pushed: true })]),
  ],
  many: () => [meeting('m5', 9, 'Quarterly planning', Array.from({ length: 45 }, (_, i) => action(`Follow-up ${i + 1}`)))],
  // The host's project label: one group per project ignoring case and repeated spaces, labelled as on the newest review.
  // Meetings without one (older host) or with "" stay on their own after the groups.
  projects: () => [
    meeting('p1', 19, 'Launch planning', [action('Send the revised budget to Priya', { owner: 'You', due_date: '2026-12-04' }), action('Book the venue walkthrough')],
      2, inProject('Apollo  Launch', '2026-12-03T15:00:00Z')),
    meeting('p2', 18, 'Retro', [action('Fix the flaky test')], 1, inProject(undefined, '2026-12-03T09:00:00Z')),
    meeting('p3', 17, 'Design review', [action('Share the updated mockups')], 1, inProject('apollo launch', '2026-12-02T15:00:00Z')),
    meeting('p4', 16, '季度规划会议', [action('整理第三季度渠道合作伙伴的反馈并发给市场团队')], 1,
      inProject('华东区域市场拓展与渠道合作伙伴关系深化项目第三阶段执行与复盘', '2026-12-02T10:00:00Z')),
    meeting('p5', 15, 'Customer onboarding sync', [action('Write the onboarding checklist'), action('Ask legal about the data terms')], 2,
      inProject('Customer onboarding experience redesign for enterprise accounts in North America', '2026-12-01T15:00:00Z')),
    meeting('p6', 14, 'Standup', [action('Share the release notes')], 1, inProject('', '2026-12-01T09:00:00Z')),
  ],
}

// The fake server keeps its state for the tab, so a reload sees earlier adds and clears.
// Offline, every request fails as fetch does without a network and is listed apart from delivered calls.
type Call = { path: string; body?: any; at: number; done?: number }
const storeKey = 'meeting-followups-server-' + scenario
const state: { meetings: Meeting[]; calls: Call[]; offlineCalls: Call[]; offline: boolean; failClear: number; clearStatus: number; failPush: number; pushStatus: number } =
  { offlineCalls: [], offline: false, clearStatus: 400, failPush: 0, pushStatus: 422,
    ...(JSON.parse(sessionStorage.getItem(storeKey) || 'null') || { meetings: scenarios[scenario](), calls: [], failClear: 0 }) }
const save = () => sessionStorage.setItem(storeKey, JSON.stringify(state))
const rejected = (text: string, status: number) => Object.assign(Error(text), { status })
;(window as any).__meetings = state
;(window as any).__failClear = (n: number, status = 400) => { state.failClear = n; state.clearStatus = status; save() }
;(window as any).__failPush = (n: number, status = 422) => { state.failPush = n; state.pushStatus = status; save() }
;(window as any).__offline = (on: boolean) => { state.offline = on; save() }
;(window as any).__forget = forgetMeetingFollowups

const request: ReviewRequest = async <T,>(path: string, body?: any): Promise<T> => {
  const call: Call = { path, body: body && structuredClone(body), at: performance.now() }
  if (state.offline) {
    state.offlineCalls.push(call); save()
    await new Promise(resolve => setTimeout(resolve, 10))
    throw new TypeError('Failed to fetch')
  }
  state.calls.push(call); save()
  await new Promise(resolve => setTimeout(resolve, 30))
  const finish = (value: unknown) => { call.done = performance.now(); save(); return value as T }
  const live = state.meetings.filter(m => !m.review.cleared)
  if (path.endsWith('/todo-reviews/refresh'))
    return finish({ head: Math.max(0, ...state.meetings.map(m => m.review.sequence)), before: null, reviews: live.map(m => m.review) })
  if (path.endsWith('/todo-reviews/clear')) {
    if (state.failClear > 0) { state.failClear--; save(); throw rejected('Fixture could not clear the review', state.clearStatus) }
    for (const m of state.meetings) if (m.review.sequence <= body.through && (!body.meeting_id || body.meeting_id === m.review.meeting_id)) m.review.cleared = true
    return finish({})
  }
  if (path.endsWith('/todo-reviews/skip')) {
    // Skips follow the account: the fixture keeps them on the review, as the server does.
    const review = state.meetings.find(m => m.review.meeting_id === body.meeting_id)?.review as any
    if (!review || review.analysis_id !== body.analysis_id) throw rejected('This meeting review has changed', 409)
    const set = new Set<number>([...(review.skipped ?? []), ...body.skip])
    for (const i of body.restore) set.delete(i)
    review.skipped = [...set].sort()
    if (!review.skipped.length) delete review.skipped
    return finish({ skipped: true })
  }
  const match = /\/meetings\/([^/]+)\/todo-push$/.exec(path)
  const target = match && state.meetings.find(m => m.review.meeting_id === decodeURIComponent(match[1]))
  if (target && !body) return finish({ analysis_id: target.review.analysis_id, analysis_fingerprint: 'fp-' + target.review.meeting_id, transcript_revision: 3, actions: target.actions })
  if (target) {
    if (state.failPush > 0) { state.failPush--; save(); throw rejected('Fixture rejected these tasks', state.pushStatus) }
    for (const item of body.actions) target.actions[item.index].pushed = true
    return finish({ source_revision: 3, records: [{ record_type: 'task', record_id: 'task-' + state.calls.length }] })
  }
  throw Error('Unhandled fixture request ' + path)
}

const tasks = ['Prepare the quarterly report', 'Call the dentist', 'Review the pull request']
function Harness() {
  return <div className="app-shell" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
    <div className="add-task"><div className="add-task-row"><input aria-label="New task" placeholder="Add a task" /></div></div>
    <MeetingMonitor owner="fixture-user" request={request} onAdded={() => { (window as any).__added = ((window as any).__added || 0) + 1 }} />
    <div className="task-list">{tasks.map(text => <div key={text} className="task-entry"><div className="task-item main-task">
      <button type="button" className="task-checkbox" aria-label={'Complete ' + text} />
      <div className="task-content-flow"><div className="task-title-line"><span className="task-text">{text}</span></div></div>
    </div></div>)}</div>
  </div>
}
void loadLanguage()
createRoot(document.getElementById('root')!).render(<React.StrictMode><Harness /></React.StrictMode>)
